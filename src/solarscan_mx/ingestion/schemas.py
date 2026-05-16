"""Pydantic schemas para ingesta de recibos CFE."""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field, field_validator

TariffCategoryStr = Literal["1", "1A", "1B", "1C", "1D", "1E", "1F", "DAC"]
ConfidenceLevel = Literal["high", "medium", "low"]
DataSource = Literal["xml_cfdi", "pdf", "html", "unknown"]

# Rango de días aceptado para considerar un bimestre "regular".
# CFE factura nominalmente cada 60 días; aceptamos ±5 días por variación de calendario.
# Fuera de este rango: lectura acumulada/cortada que distorsiona promedios.
BIMESTRE_DAYS_MIN = 55
BIMESTRE_DAYS_MAX = 65


class ConsumptionPeriod(BaseModel):
    """Un período histórico de consumo bimestral."""

    period_label: str = Field(..., description='Etiqueta humana, ej. "MAR 2026"')
    year: int = Field(..., ge=2015, le=2050)
    month_end: int = Field(..., ge=1, le=12)
    kwh: float | None = Field(None, ge=0)
    amount_mxn: float | None = Field(None, ge=0)

    days_in_period: int | None = Field(
        None, ge=1, le=200,
        description="Días facturados. ~60 nominal. >65 indica acumulado de varios bimestres.",
    )
    is_estimated: bool | None = Field(
        None,
        description="True si la lectura fue estimada por CFE (no medida). XML CFDI: ESTIMACION != 0.",
    )
    data_source: DataSource | None = Field(
        None, description="Fuente del dato: xml_cfdi, pdf, html, unknown."
    )


class CFEReceiptExtraction(BaseModel):
    """Extracción estructurada de un recibo CFE doméstico."""

    service_number: str | None = None
    address_raw: str | None = None
    municipality: str | None = None
    state: str | None = None

    tariff_category: TariffCategoryStr | None = None
    tariff_category_confidence: ConfidenceLevel = "low"

    current_period_start: date | None = None
    current_period_end: date | None = None
    current_period_kwh: float | None = Field(None, ge=0)
    current_period_amount_mxn: float | None = Field(None, ge=0)

    consumption_history: list[ConsumptionPeriod] = Field(
        default_factory=list,
        description="Hasta 6 bimestres ordenados de más reciente a más antiguo.",
    )
    estimated_annual_kwh: float | None = Field(None, ge=0)
    estimated_annual_kwh_confidence: ConfidenceLevel = "low"

    missing_fields: list[str] = Field(default_factory=list)
    notes: str | None = None

    @field_validator("consumption_history")
    @classmethod
    def _max_six_periods(cls, v: list[ConsumptionPeriod]) -> list[ConsumptionPeriod]:
        if len(v) > 6:
            raise ValueError("consumption_history acepta máximo 6 períodos bimestrales")
        return v

    def derive_annual_kwh(self) -> tuple[float | None, ConfidenceLevel]:
        """Calcula kWh anuales esperados, filtrando bimestres no comparables.

        Un bimestre cuenta como "limpio" si:
          - tiene kWh válido (no None)
          - days_in_period dentro de [55, 65] (o None: no se sabe, asumimos OK)
          - is_estimated != True (o None: no se sabe, asumimos medido)

        Reglas (validadas con n=3 cuentas reales 2026-05):
          - ≥4 bimestres limpios → avg × 6, confidence="high"
          - 3 bimestres limpios → avg × 6, confidence="medium"
          - 1–2 bimestres limpios → avg × 6, confidence="low"
          - 0 bimestres limpios pero hay kWh válidos → fallback al promedio
            crudo × 6 (incluye estimados/acumulados), confidence="low"
          - 0 kWh válidos → None, confidence="low"

        El filtro previene los dos modos de falla observados en datos reales:
          (a) JUL acumulado (180 d) inflando el promedio
          (b) MAY estimado a kWh casi-cero arrastrando el promedio a la baja
        """
        clean: list[float] = []
        for p in self.consumption_history:
            if p.kwh is None:
                continue
            if p.is_estimated is True:
                continue
            if p.days_in_period is not None and not (
                BIMESTRE_DAYS_MIN <= p.days_in_period <= BIMESTRE_DAYS_MAX
            ):
                continue
            clean.append(p.kwh)

        n_clean = len(clean)
        if n_clean >= 1:
            avg = sum(clean) / n_clean
            annual = avg * 6
            if n_clean >= 4:
                conf: ConfidenceLevel = "high"
            elif n_clean == 3:
                conf = "medium"
            else:
                conf = "low"
            return float(annual), conf

        raw = [p.kwh for p in self.consumption_history if p.kwh is not None]
        if not raw:
            return None, "low"
        return float((sum(raw) / len(raw)) * 6), "low"

    def derive_observed_mxn_per_kwh(self) -> tuple[float | None, ConfidenceLevel]:
        """Calcula la tarifa MXN/kWh efectiva observada en el recibo.

        Es lo que CFE realmente le cobró al usuario por kWh consumido,
        promediado sobre bimestres "limpios" del historial. Sirve para
        bypassear el dataset estático de tarifas mensuales (BLOCKER 5
        Camino D: usar la factura del usuario como verdad fundamental).

        Un bimestre cuenta para el promedio si:
          - tiene tanto `kwh` como `amount_mxn` (ambos no None y >0)
          - days_in_period en [55, 65] o None
          - is_estimated != True

        Confidence:
          - ≥4 bimestres limpios → "high"
          - 3 bimestres → "medium"
          - 1-2 bimestres → "low"
          - 0 bimestres con monto+kWh → (None, "low") — el caller debe
            caer al dataset estático
        """
        clean_rates: list[float] = []
        for p in self.consumption_history:
            if p.kwh is None or p.kwh <= 0:
                continue
            if p.amount_mxn is None or p.amount_mxn <= 0:
                continue
            if p.is_estimated is True:
                continue
            if p.days_in_period is not None and not (
                BIMESTRE_DAYS_MIN <= p.days_in_period <= BIMESTRE_DAYS_MAX
            ):
                continue
            clean_rates.append(p.amount_mxn / p.kwh)

        n_clean = len(clean_rates)
        if n_clean == 0:
            return None, "low"

        avg_rate = sum(clean_rates) / n_clean
        if n_clean >= 4:
            conf: ConfidenceLevel = "high"
        elif n_clean == 3:
            conf = "medium"
        else:
            conf = "low"
        return float(round(avg_rate, 4)), conf


class IngestionError(BaseModel):
    """Respuesta de error estructurada."""

    detail: str
    code: Literal[
        "consent_required",
        "file_too_large",
        "invalid_content_type",
        "extraction_failed",
        "rate_limit_exceeded",
        "upstream_timeout",
    ]
