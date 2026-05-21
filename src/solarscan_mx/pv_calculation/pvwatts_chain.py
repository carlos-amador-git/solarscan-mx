"""PVWatts ModelChain — cálculo anual de generación PV.

Modelo NREL PVWatts v5 (mismo que Project Sunroof y SAM): simplificación
físicamente fundamentada que evita las suposiciones rotas del notebook
sunscan-app (~8800 kWh constante en cualquier latitud del planeta).
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    import pandas as pd


# Pérdidas detalladas para PVWatts losses block (suma = 15%).
# IMPORTANTE: esta suma debe coincidir con SystemSpec.losses_frac * 100
# para evitar 1% de discrepancia silenciosa entre simulate_annual (pvlib
# local) y simulate_annual_pvgis_server (pvgis server-side, que recibe
# losses_frac directo). Si modificas este dict, ajusta SystemSpec.losses_frac.
DEFAULT_PVWATTS_LOSSES = {
    "soiling": 2.0,
    "shading": 3.0,
    "snow": 0.0,
    "mismatch": 2.0,
    "wiring": 2.0,
    "connections": 0.5,
    "lid": 1.5,
    "nameplate_rating": 1.0,
    "age": 0.0,
    "availability": 3.0,
}
DEFAULT_LOSSES_FRAC = sum(DEFAULT_PVWATTS_LOSSES.values()) / 100  # = 0.15


@dataclass(frozen=True)
class SystemSpec:
    """Especificación técnica del sistema PV.

    Defaults representativos de una instalación residencial mexicana
    (módulos monocristalinos típicos 2024–2025).

    NOTA sobre `losses_frac`: se usa SOLO por `simulate_annual_pvgis_server`
    (pvgis pasa este valor a su API como `loss=`). El motor local
    `simulate_annual` aplica `DEFAULT_PVWATTS_LOSSES` (dict por componente)
    via pvlib losses_model='pvwatts'. Ambos deben dar la misma suma (15%)
    o introduces un sesgo silencioso entre los dos motores comparativos.
    """

    capacity_kw: float
    tilt_deg: float = 20.0          # promedio MX (similar a latitud baja)
    azimuth_deg: float = 180.0      # sur (hemisferio norte)
    # 0.15 = suma de DEFAULT_PVWATTS_LOSSES; alinea pvlib local vs pvgis-server.
    losses_frac: float = DEFAULT_LOSSES_FRAC
    inverter_eff: float = 0.96      # eficiencia inversor moderno
    pdc0_per_kw: float = 1.0        # 1 kW DC → 1 kW STC nameplate

    def __post_init__(self) -> None:
        if self.capacity_kw <= 0:
            raise ValueError(f"capacity_kw debe ser > 0, recibido {self.capacity_kw}")
        if not 0 <= self.tilt_deg <= 90:
            raise ValueError(f"tilt_deg fuera de [0, 90]: {self.tilt_deg}")
        if not 0 <= self.azimuth_deg <= 360:
            raise ValueError(f"azimuth_deg fuera de [0, 360]: {self.azimuth_deg}")
        if not 0 <= self.losses_frac < 1:
            raise ValueError(f"losses_frac fuera de [0, 1): {self.losses_frac}")


@dataclass(frozen=True)
class AnnualResult:
    """Resultado anual de simulación PV."""

    annual_kwh: float
    specific_yield_kwh_per_kw: float  # kWh/kWp/año — métrica clave para sanity-check
    capacity_factor: float            # generación real / generación teórica continua
    # L3 (Sprint L) — distribución mensual derivada del mismo run (hourly→monthly).
    # Len = 12, índice 0=enero ... 11=diciembre. Suma ≈ annual_kwh ±2% (redondeo).
    # Reemplaza el perfil sintético del Sparkline H4 frontend con datos PVGIS reales.
    monthly_kwh: tuple[float, ...] = ()


def simulate_annual(
    lat: float,
    lon: float,
    system: SystemSpec,
    tmy: pd.DataFrame,
) -> AnnualResult:
    """Corre PVWatts ModelChain anual.

    Args:
        lat, lon: ubicación del sistema (decimal degrees).
        system: SystemSpec con capacidad y geometría.
        tmy: DataFrame TMY de PVGIS (`get_tmy()`), con ghi/dni/dhi/temp_air/wind_speed.

    Returns:
        AnnualResult con kWh, yield específico y capacity factor.
    """
    from pvlib.location import Location
    from pvlib.modelchain import ModelChain
    from pvlib.pvsystem import PVSystem
    from pvlib.temperature import TEMPERATURE_MODEL_PARAMETERS

    location = Location(latitude=lat, longitude=lon, tz="UTC")

    pdc0_w = system.capacity_kw * 1000.0  # kW → W
    pv_system = PVSystem(
        surface_tilt=system.tilt_deg,
        surface_azimuth=system.azimuth_deg,
        module_parameters={"pdc0": pdc0_w, "gamma_pdc": -0.004},
        inverter_parameters={"pdc0": pdc0_w, "eta_inv_nom": system.inverter_eff},
        # close_mount: panel pegado al techo, peor disipación térmica.
        # Más realista para residencial que open_rack (instalación racks ground-mount).
        temperature_model_parameters=TEMPERATURE_MODEL_PARAMETERS["sapm"]["close_mount_glass_glass"],
        # Las mismas pérdidas que recibe pvgis-server via system.losses_frac
        # (suma = 15%). Centralizado en DEFAULT_PVWATTS_LOSSES arriba.
        losses_parameters=DEFAULT_PVWATTS_LOSSES,
    )

    # losses_model="pvwatts" obligatorio para que se apliquen las pérdidas
    # definidas en losses_parameters (sin esto se ignoran y los kWh se inflan ~15%).
    chain = ModelChain(
        pv_system,
        location,
        aoi_model="physical",
        spectral_model="no_loss",
        losses_model="pvwatts",
    )

    # PVWatts DC + losses + inversor
    chain.run_model(tmy)

    # ac es Series horaria en W; sumamos y convertimos a kWh
    ac_series_w = chain.results.ac.fillna(0)
    annual_kwh = float(ac_series_w.sum() / 1000.0)
    specific_yield = annual_kwh / system.capacity_kw
    capacity_factor = annual_kwh / (system.capacity_kw * 8760)

    # L3 — Agregación hourly→monthly del mismo run. Resampleamos por mes
    # calendario (índice DatetimeIndex UTC) y construimos un tuple de 12
    # floats enero…diciembre. Si el índice tiene gaps (no debería con TMY
    # de 8760 filas pero defendemos), rellenamos con 0.0 los meses faltantes.
    monthly_w_sum = ac_series_w.groupby(ac_series_w.index.month).sum()
    monthly_kwh = tuple(
        float(monthly_w_sum.get(m, 0.0) / 1000.0) for m in range(1, 13)
    )

    return AnnualResult(
        annual_kwh=annual_kwh,
        specific_yield_kwh_per_kw=specific_yield,
        capacity_factor=capacity_factor,
        monthly_kwh=monthly_kwh,
    )
