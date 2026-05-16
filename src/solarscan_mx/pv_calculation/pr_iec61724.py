"""pr_iec61724 — Performance Ratio según IEC 61724-1:2021.

Sprint E1.

Implementa dos definiciones de PR:

1. **PR tradicional** (`pr_traditional`):
       PR = Y_f / Y_r = (E_AC / P_STC) / (H_POA / G_STC)
   donde:
       Y_f = energía AC final (kWh) / potencia nameplate STC (kW)
       Y_r = irradiación en plano de array (kWh/m²) / G_STC (1 kW/m²)

   Esta es la versión clásica pero CASTIGA injustamente a sitios cálidos:
   en Mérida (>32 °C ambient) el módulo opera lejos de 25 °C STC y el PR
   baja sin que el sistema esté mal diseñado.

2. **PR weather-corrected** (`pr_weather_corrected`):
   Corrige Y_r por temperatura célula vs STC:
       PR_wc = Y_f / (Y_r × CK)
   donde CK = factor de corrección térmica = 1 + γ_pdc × (T_cell_avg - 25)
   (γ_pdc típicamente -0.004 /°C ⇒ módulos calientes producen menos).

   Esta versión (recomendada por IEC 61724-1:2021 § 9) hace comparables
   sitios con climas distintos. Un experto pedirá ESTA para validar.

Referencia: IEC 61724-1:2021 — "Photovoltaic system performance,
Part 1: Monitoring". Ver también NREL TR-6A20-62641 § 3.4.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class PRResult:
    """Resultado del cómputo de PR.

    Atributos:
        pr_traditional: PR clásico, sin corrección térmica.
        pr_weather_corrected: PR corregido por T_cell promedio (IEC 61724-1).
        y_f: Yield final = E_AC / P_STC (h/year equivalent).
        y_r: Yield reference = H_POA / G_STC (h/year equivalent).
        t_cell_avg: T_cell promedio anual usada en el corrector (°C).
        ck_correction: factor de corrección térmica aplicado.
    """

    pr_traditional: float
    pr_weather_corrected: float
    y_f: float
    y_r: float
    t_cell_avg: float
    ck_correction: float

    def __post_init__(self) -> None:
        # Sanity ranges: PR realista 0.6-0.95 (>1 imposible físicamente)
        if not 0 <= self.pr_traditional <= 1.2:
            raise ValueError(
                f"pr_traditional fuera de rango razonable [0, 1.2]: {self.pr_traditional}"
            )
        if not 0 <= self.pr_weather_corrected <= 1.2:
            raise ValueError(
                f"pr_weather_corrected fuera de rango razonable [0, 1.2]: {self.pr_weather_corrected}"
            )


def compute_pr(
    *,
    ac_annual_kwh: float,
    poa_annual_kwh_per_m2: float,
    capacity_kw: float,
    t_cell_avg_c: float,
    gamma_pdc: float = -0.004,
    t_stc_c: float = 25.0,
) -> PRResult:
    """Computa PR tradicional + weather-corrected.

    Args:
        ac_annual_kwh: energía AC anual entregada (kWh).
        poa_annual_kwh_per_m2: irradiación POA anual (kWh/m²).
        capacity_kw: potencia nameplate del sistema a STC (kW).
        t_cell_avg_c: T_cell promedio anual ponderada por irradiancia (°C).
            **Importante**: el promedio simple desvirtúa el resultado —
            debe ser el promedio ponderado por POA (capítulos calientes
            pesan más). El llamador es responsable de esa ponderación.
        gamma_pdc: coef. temperatura del módulo (1/°C). Default -0.004
            para Si monocristalino típico. -0.0045 para poly. -0.0028
            para HJT/heterojunction.
        t_stc_c: temperatura STC. Default 25 °C (standard).

    Returns:
        PRResult con ambas versiones + diagnósticos.

    Raises:
        ValueError si capacity_kw <= 0 o si el PR resultante no es físico.
    """
    if capacity_kw <= 0:
        raise ValueError(f"capacity_kw debe ser > 0, recibido {capacity_kw}")
    if poa_annual_kwh_per_m2 <= 0:
        raise ValueError(
            f"poa_annual_kwh_per_m2 debe ser > 0, recibido {poa_annual_kwh_per_m2}"
        )

    # Y_f: kWh / kW = horas equivalentes a P_STC
    y_f = ac_annual_kwh / capacity_kw
    # Y_r: kWh/m² / (kW/m²) = horas equivalentes a G_STC (1 kW/m² = 1000 W/m²)
    y_r = poa_annual_kwh_per_m2 / 1.0  # G_STC = 1 kW/m²

    # PR tradicional
    pr_traditional = y_f / y_r if y_r > 0 else 0.0

    # Corrector térmico CK (IEC 61724-1:2021)
    ck = 1.0 + gamma_pdc * (t_cell_avg_c - t_stc_c)
    pr_weather_corrected = y_f / (y_r * ck) if (y_r > 0 and ck > 0) else 0.0

    return PRResult(
        pr_traditional=pr_traditional,
        pr_weather_corrected=pr_weather_corrected,
        y_f=y_f,
        y_r=y_r,
        t_cell_avg=t_cell_avg_c,
        ck_correction=ck,
    )


def interpret_pr(pr: float) -> str:
    """Mensaje interpretativo del valor de PR (texto humano)."""
    if pr < 0.6:
        return "PR bajo (<0.6) — sistema probablemente con pérdidas excesivas o sombreado severo."
    if pr < 0.75:
        return "PR aceptable pero mejorable (0.6-0.75)."
    if pr < 0.85:
        return "PR bueno (0.75-0.85) — sistema bien diseñado."
    if pr <= 0.95:
        return "PR excelente (0.85-0.95) — sistema de alta eficiencia."
    return "PR sospechoso (>0.95) — verificar instrumentación o supuestos."
