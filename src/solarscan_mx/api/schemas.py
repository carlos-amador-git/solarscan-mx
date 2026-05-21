"""Pydantic schemas para FastAPI — entrada/salida del estimador."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator

from ..detection.geo_validation import is_in_mexico

TariffCategoryStr = Literal["1", "1A", "1B", "1C", "1D", "1E", "1F", "DAC"]


class FinancialInputsPayload(BaseModel):
    """Parámetros financieros opcionales para NPV/IRR. Defaults documentados."""

    discount_rate: float | None = Field(
        None, gt=0, lt=1,
        description="Tasa de descuento anual (0-1). Default 0.10 (Banxico CETES 28d).",
    )
    electricity_inflation_rate: float | None = Field(
        None, ge=0, lt=1,
        description="Inflación anual CFE (0-1). Default 0.06 (DOF 2018-2025).",
    )
    system_lifetime_years: int | None = Field(
        None, ge=1, le=40,
        description="Vida útil del sistema en años. Default 25 (Tier-1 warranty).",
    )
    annual_degradation: float | None = Field(
        None, ge=0, lt=0.1,
        description="Degradación anual del panel (0-0.1). Default 0.005 (NREL).",
    )


class EstimateRequest(BaseModel):
    """Petición de estimación de potencial solar para un punto."""

    lat: float = Field(..., ge=-90, le=90, description="Latitud WGS84")
    lon: float = Field(..., ge=-180, le=180, description="Longitud WGS84")
    capacity_kw: float = Field(5.0, gt=0, le=100, description="Capacidad PV instalada (kWp)")
    tilt_deg: float = Field(20.0, ge=0, le=90)
    azimuth_deg: float = Field(180.0, ge=0, le=360)
    annual_consumption_kwh: float | None = Field(
        None, ge=0, description="Consumo anual en kWh para cálculo de ahorro CFE"
    )
    tariff_category: TariffCategoryStr | None = Field(
        None,
        description="Categoría tarifaria CFE doméstica (la trae el recibo). "
        "Si se omite, no se calcula ahorro.",
    )
    dac_region: str | None = Field(
        None,
        description="Sólo si tariff_category=DAC. Región CFE: 'Baja California', "
        "'Baja California Sur', 'Central', 'Noroeste', 'Norte y Noreste', 'Sur y Peninsular'.",
    )
    observed_mxn_per_kwh: float | None = Field(
        None, gt=0, le=20,
        description="Tarifa efectiva MXN/kWh derivada del recibo del usuario "
        "(via CFEReceiptExtraction.derive_observed_mxn_per_kwh). Si se envía, "
        "se usa como tarifa plana sobre el dataset estático CFE. BLOCKER 5 "
        "Camino D — la realidad del recibo > tabla mensual desactualizable.",
    )
    financial: FinancialInputsPayload | None = Field(
        None,
        description="Si se envía, calcula NPV/IRR/breakeven. Cualquier campo "
        "omitido usa los defaults documentados.",
    )

    @field_validator("lat", "lon", mode="after")
    @classmethod
    def _validate_mexico(cls, v, info):
        # Validamos tras tener ambas coords; chequeo final en model_validator
        return v

    def ensure_in_mexico(self) -> None:
        """Falla con HTTP 422 vía router si el punto está fuera de MX."""
        if not is_in_mexico(self.lat, self.lon):
            raise ValueError(
                f"Punto ({self.lat}, {self.lon}) fuera de México continental"
            )


class PVResultPayload(BaseModel):
    annual_kwh: float
    specific_yield_kwh_per_kw: float
    capacity_factor: float
    # L3 (Sprint L) — Distribución mensual real (PVGIS hourly→monthly).
    # Opcional para backwards compat con clientes que ya consumían el endpoint.
    # Cuando viene poblado: len=12 (enero…diciembre), suma ≈ annual_kwh ±2%.
    # Cuando es None: cliente debe fallback a perfil sintético (con etiqueta).
    monthly_kwh: list[float] | None = None


class EconomicsPayload(BaseModel):
    annual_savings_mxn: float | None = None
    annual_bill_without_pv_mxn: float | None = None
    annual_bill_with_pv_mxn: float | None = None
    tariff_category: str | None = None
    season_used_for_pricing: str | None = None
    dac_region: str | None = None
    tariff_dataset_source: str | None = None
    note: str | None = None


class SystemRecommendationPayload(BaseModel):
    """Tamaño físico recomendado del sistema (siempre se devuelve)."""

    panels_recommended: int = Field(..., description="Número de paneles necesarios")
    panel_watts_assumed: int = Field(..., description="Potencia por panel (Wp) asumida")
    source: str = Field(..., description="Cita pública de la asunción de potencia/panel")


class InvestmentRangePayload(BaseModel):
    """Rango orientativo de inversión total (no es cotización)."""

    low_mxn: float
    mid_mxn: float
    high_mxn: float
    range_per_kwp_mxn_low: float
    range_per_kwp_mxn_high: float
    source: str


class PaybackPayload(BaseModel):
    """Payback simple en años (low = inversión baja / ahorro)."""

    payback_years_low: float
    payback_years_high: float
    note: str


class FinancialResultPayload(BaseModel):
    """Resultados de NPV/IRR/breakeven cuando el usuario envía `financial` inputs."""

    npv_mxn: float = Field(..., description="Valor Presente Neto en MXN al año 0")
    irr_percent: float | None = Field(
        None, description="Tasa Interna de Retorno (% anual). null si no converge."
    )
    breakeven_year: int | None = Field(
        None,
        description="Primer año con cashflow acumulado ≥0. "
        "null si no recupera la inversión en system_lifetime_years.",
    )
    cumulative_savings_lifetime_mxn: float = Field(
        ..., description="Suma de cashflows de operación (sin descontar)"
    )
    discount_rate_used: float
    electricity_inflation_rate_used: float
    system_lifetime_years_used: int
    annual_degradation_used: float
    source: str = Field(..., description="Cita pública de las asunciones financieras")


class EstimateResponse(BaseModel):
    """Respuesta consolidada del estimador."""

    location: dict[str, float]
    pv: PVResultPayload
    system: SystemRecommendationPayload
    investment: InvestmentRangePayload
    payback: PaybackPayload | None = None
    financial: FinancialResultPayload | None = None
    economics: EconomicsPayload


class BBoxPayload(BaseModel):
    """Bounding box geográfico para `/detect`."""

    south: float = Field(..., ge=-90, le=90)
    west: float = Field(..., ge=-180, le=180)
    north: float = Field(..., ge=-90, le=90)
    east: float = Field(..., ge=-180, le=180)


class DetectRequest(BaseModel):
    bbox: BBoxPayload


class PolygonPayload(BaseModel):
    area_m2: float
    centroid_lat: float
    centroid_lon: float


class DetectResponse(BaseModel):
    polygons: list[PolygonPayload]
    total_area_m2: float
    usable_area_m2: float
    count_above_50m2: int
    cache_hit: bool


class ManualPeriodEntry(BaseModel):
    """Un bimestre capturado manualmente (sin XML CFDI)."""

    period_label: str = Field(..., min_length=1, max_length=40, description='Ej. "MAR 2026"')
    year: int = Field(..., ge=2015, le=2050)
    month_end: int = Field(..., ge=1, le=12)
    kwh: float = Field(..., ge=0, description="Consumo bimestral en kWh")


class ManualIngestRequest(BaseModel):
    """Captura manual del recibo CFE para usuarios sin XML.

    Devuelve el mismo `CFEReceiptExtraction` que la ruta XML, marcando cada
    período con `data_source='html'` y `tariff_category_confidence='medium'`
    (el usuario afirma su categoría — no la inferimos del recibo).
    """

    tariff_category: TariffCategoryStr = Field(
        ..., description="Categoría tarifaria CFE (1, 1A–1F, DAC)."
    )
    state: str | None = Field(None, max_length=80, description="Estado (opcional, sólo informativo)")
    municipality: str | None = Field(None, max_length=80, description="Municipio (opcional)")
    periods: list[ManualPeriodEntry] = Field(
        ..., min_length=1, max_length=6,
        description="1 a 6 bimestres, de más reciente a más antiguo.",
    )

    @field_validator("periods")
    @classmethod
    def _at_most_six(cls, v: list[ManualPeriodEntry]) -> list[ManualPeriodEntry]:
        # pydantic min_length/max_length ya cubre, pero mensaje explícito ayuda al UX.
        if not 1 <= len(v) <= 6:
            raise ValueError("periods debe tener entre 1 y 6 bimestres")
        return v


# =========================================================================
# Expert Estimate (Sprint E2) — POST /v1/expert-estimate
# =========================================================================
class ExpertAssumptionsPayload(BaseModel):
    """Override de assumptions para el endpoint expert-estimate.

    Cada campo es opcional: si no se manda, se usa el default de
    `LossesAssumptions` (citado en NREL/IEA PVPS).
    """

    # System losses breakdown
    soiling_percent: float | None = Field(None, ge=0, le=30)
    shading_uniform_percent: float | None = Field(None, ge=0, le=30)
    mismatch_percent: float | None = Field(None, ge=0, le=10)
    wiring_dc_percent: float | None = Field(None, ge=0, le=10)
    connections_percent: float | None = Field(None, ge=0, le=5)
    lid_percent: float | None = Field(None, ge=0, le=10)
    nameplate_percent: float | None = Field(None, ge=0, le=10)
    availability_percent: float | None = Field(None, ge=0, le=20)
    other_percent: float | None = Field(None, ge=0, le=20)

    # Architecture
    dc_ac_ratio: float | None = Field(None, ge=1.0, le=1.5)
    inverter_efficiency_percent: float | None = Field(None, ge=85, le=99)
    albedo: float | None = Field(None, ge=0, le=1)
    degradation_percent_per_year: float | None = Field(None, ge=0, le=2)
    gamma_pdc: float | None = Field(None, ge=-0.01, le=0)

    # Choice of models (validados con literales)
    transposition_model: str | None = Field(
        None,
        pattern="^(isotropic|haydavies|reindl|king|perez)$",
    )
    iam_model: str | None = Field(
        None, pattern="^(ashrae|physical|sapm|martin_ruiz)$"
    )
    spectral_model: str | None = Field(
        None, pattern="^(none|first_solar_2015)$"
    )
    cell_temp_model: str | None = Field(
        None, pattern="^(sapm_close|sapm_open|sapm_insulated|faiman|pvsyst)$"
    )
    shading_mode: str | None = Field(
        None, pattern="^(flat|pvgis_horizon)$"
    )

    # Uncertainty overrides
    sigma_resource_percent: float | None = Field(None, ge=0, le=20)
    sigma_transposition_percent: float | None = Field(None, ge=0, le=20)
    sigma_soiling_percent: float | None = Field(None, ge=0, le=10)
    sigma_degradation_percent: float | None = Field(None, ge=0, le=10)


class ExpertEstimateRequest(BaseModel):
    """Request del endpoint /v1/expert-estimate."""

    lat: float = Field(..., ge=-90, le=90)
    lon: float = Field(..., ge=-180, le=180)
    capacity_kw: float = Field(5.0, gt=0, le=100)
    tilt_deg: float = Field(20.0, ge=0, le=90)
    azimuth_deg: float = Field(180.0, ge=0, le=360)
    assumptions: ExpertAssumptionsPayload | None = None
    include_hourly: bool = Field(
        False,
        description="Si true, devuelve hourly_data[8760]. Sube payload a ~500 kB.",
    )

    def ensure_in_mexico(self) -> None:
        if not is_in_mexico(self.lat, self.lon):
            raise ValueError(
                f"Punto ({self.lat}, {self.lon}) fuera de México continental"
            )


class LossStepPayload(BaseModel):
    step: str
    label: str
    value_kwh: float
    delta_percent: float
    model_applied: str
    source_citation: str


class PRPayload(BaseModel):
    pr_traditional: float
    pr_weather_corrected: float
    y_f: float
    y_r: float
    t_cell_avg_c: float
    ck_correction: float


class UncertaintyPayload(BaseModel):
    p50_kwh: float
    p90_kwh: float
    p95_kwh: float
    sigma_total_percent: float
    breakdown: dict[str, float]
    method: str
    citation: str


class ComparisonPVGISPayload(BaseModel):
    annual_kwh: float
    delta_kwh_vs_local: float
    delta_percent_vs_local: float
    note: str


class HourlyDataPayload(BaseModel):
    ghi_w_m2: list[float]
    poa_w_m2: list[float]
    ac_kw: list[float]


class ExpertEstimateResponse(BaseModel):
    """Response del endpoint /v1/expert-estimate."""

    pv: dict  # annual_kwh, specific_yield_kwh_per_kw, capacity_factor, pr stuff
    losses_waterfall: list[LossStepPayload]
    pr: PRPayload
    uncertainty: UncertaintyPayload
    comparison_pvgis_server: ComparisonPVGISPayload
    hourly_data: HourlyDataPayload | None = None
    assumptions_used: dict
    engine: dict
    sources_citations: list[str]
    case_signature_sha256: str
