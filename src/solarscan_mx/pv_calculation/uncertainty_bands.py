"""uncertainty_bands — P50/P90 según IEA PVPS Task 13 Report 18.

Sprint E1.

Combinación de incertidumbres en una estimación anual PV usando RSS
(Root Sum of Squares) por categoría:

    σ_total = √(σ_recurso² + σ_transposición² + σ_soiling² + σ_degradación²)

P50 = valor mediano (típicamente el output central del modelo).
P90 = P50 × (1 - 1.282 × σ_total)
    → 90% de los años de operación esperaríamos generación >= P90.
    → 1.282 = inverso normal para 90% (one-sided).

Valores por defecto de cada σ tomados de IEA PVPS T13-18:
    σ_recurso (irradiancia interanual): 4%
    σ_transposición (modelos POA): 3%
    σ_soiling (suciedad): 2%
    σ_degradación (de panel + interconexiones): 1%

Estos son rangos conservadores para una estimación residencial MX
con TMY PVGIS. El experto puede sobrescribir con datos de campo.

Referencia:
    Müller et al. 2020, IEA PVPS T13-18 — "Uncertainties in Yield
    Assessments and PV LCOE", Section 5: "RSS combination by category".
"""

from __future__ import annotations

from dataclasses import dataclass

# Inversa de la CDF normal one-sided para los percentiles más comunes
Z_SCORE_P90 = 1.282  # 90% one-sided (i.e. valor P10 abajo del mediano)
Z_SCORE_P95 = 1.645
Z_SCORE_P99 = 2.326


@dataclass(frozen=True)
class UncertaintyResult:
    """Resultado del análisis P50/P90."""

    p50_kwh: float
    p90_kwh: float
    p95_kwh: float
    sigma_total_percent: float
    breakdown: dict[str, float]  # categoría → σ%
    method: str
    citation: str

    def __post_init__(self) -> None:
        if self.p50_kwh <= 0:
            raise ValueError(f"p50_kwh debe ser > 0, recibido {self.p50_kwh}")
        if self.p90_kwh > self.p50_kwh:
            raise ValueError(
                f"p90_kwh ({self.p90_kwh}) debe ser <= p50_kwh ({self.p50_kwh})"
            )


def compute_uncertainty_bands(
    *,
    p50_kwh: float,
    sigma_resource_percent: float = 4.0,
    sigma_transposition_percent: float = 3.0,
    sigma_soiling_percent: float = 2.0,
    sigma_degradation_percent: float = 1.0,
    sigma_other_percent: float = 0.0,
) -> UncertaintyResult:
    """Computa P50/P90/P95 a partir del P50 y σ por categoría.

    Args:
        p50_kwh: estimación mediana del modelo (el output central).
        sigma_resource_percent: σ irradiancia (default 4% IEA PVPS).
        sigma_transposition_percent: σ modelo transposición (3%).
        sigma_soiling_percent: σ soiling (2%).
        sigma_degradation_percent: σ degradación (1%).
        sigma_other_percent: σ adicional opcional.

    Returns:
        UncertaintyResult con bandas P50/P90/P95 + breakdown.

    Raises:
        ValueError si p50_kwh <= 0 o si alguna σ negativa.
    """
    if p50_kwh <= 0:
        raise ValueError(f"p50_kwh debe ser > 0, recibido {p50_kwh}")

    for name, val in [
        ("sigma_resource", sigma_resource_percent),
        ("sigma_transposition", sigma_transposition_percent),
        ("sigma_soiling", sigma_soiling_percent),
        ("sigma_degradation", sigma_degradation_percent),
        ("sigma_other", sigma_other_percent),
    ]:
        if val < 0:
            raise ValueError(f"{name} no puede ser negativo, recibido {val}")

    # RSS combination
    sigma_total = (
        sigma_resource_percent**2
        + sigma_transposition_percent**2
        + sigma_soiling_percent**2
        + sigma_degradation_percent**2
        + sigma_other_percent**2
    ) ** 0.5

    # P90 / P95 (one-sided, lower bound — qué generación tendremos AL MENOS
    # con 90% / 95% de confianza)
    p90 = p50_kwh * (1 - Z_SCORE_P90 * sigma_total / 100)
    p95 = p50_kwh * (1 - Z_SCORE_P95 * sigma_total / 100)

    return UncertaintyResult(
        p50_kwh=p50_kwh,
        p90_kwh=p90,
        p95_kwh=p95,
        sigma_total_percent=sigma_total,
        breakdown={
            "resource": sigma_resource_percent,
            "transposition": sigma_transposition_percent,
            "soiling": sigma_soiling_percent,
            "degradation": sigma_degradation_percent,
            "other": sigma_other_percent,
        },
        method="RSS by category (IEA PVPS T13-18 §5)",
        citation="Müller et al. 2020, IEA PVPS Task 13 Report 18",
    )
