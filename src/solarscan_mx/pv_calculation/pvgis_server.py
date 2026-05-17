"""Motor alternativo: PVGIS PVcalc server-side.

NO reemplaza pvwatts_chain.py — coexisten para que un experto en PV pueda
comparar ambas implementaciones contra benchmarks (NREL PVWatts, Solargis,
Global Solar Atlas).

Diferencia conceptual:
  - pvwatts_chain.py: descarga TMY meteorológico de PVGIS y simula localmente
    con pvlib.modelchain.ModelChain (PVWatts). Más flexible, pero introduce
    decisiones modelísticas (tilt model, AOI, temperature) que pueden divergir.
  - este módulo: PVGIS calcula la generación PV en su servidor con su propio
    motor y devuelve la serie horaria de potencia. Menos flexible, pero alineado
    con World Bank / Solargis benchmarks.
"""

from __future__ import annotations

from .pvwatts_chain import AnnualResult, SystemSpec
from .upstream_resilience import upstream_retry


def simulate_annual_pvgis_server(
    lat: float,
    lon: float,
    system: SystemSpec,
    year: int = 2020,
) -> AnnualResult:
    """Cálculo PV anual usando el motor PVcalc del servidor PVGIS (JRC/EU).

    Args:
        lat, lon: punto geográfico decimal.
        system: SystemSpec — solo se usan capacity_kw, tilt_deg, azimuth_deg,
                losses_frac. El motor del servidor ignora la temperature_model
                y aplica su propio set de pérdidas.
        year: año TMY a usar (PVGIS expone múltiples años).

    Note:
        Convención azimuth de PVGIS: 0 = Sur, -90 = Este, +90 = Oeste.
        SystemSpec usa convención pvlib: 180 = Sur, 90 = Este, 270 = Oeste.
        Aquí convertimos.
    """
    from pvlib.iotools import get_pvgis_hourly

    # pvlib (180=S) → PVGIS (0=S). Resta y normaliza a [-180, 180].
    pvgis_azimuth = ((system.azimuth_deg - 180) + 180) % 360 - 180

    @upstream_retry("pvgis_hourly")
    def _fetch():
        return get_pvgis_hourly(
            latitude=lat,
            longitude=lon,
            start=year,
            end=year,
            pvcalculation=True,
            peakpower=system.capacity_kw,
            loss=system.losses_frac * 100,
            surface_tilt=system.tilt_deg,
            surface_azimuth=pvgis_azimuth,
            map_variables=True,
            timeout=30,
        )

    df, _meta = _fetch()

    annual_kwh = float(df["P"].sum() / 1000.0)
    specific_yield = annual_kwh / system.capacity_kw
    capacity_factor = annual_kwh / (system.capacity_kw * 8760)

    return AnnualResult(
        annual_kwh=annual_kwh,
        specific_yield_kwh_per_kw=specific_yield,
        capacity_factor=capacity_factor,
    )
