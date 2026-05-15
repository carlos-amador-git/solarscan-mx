"""Pydantic schemas para FastAPI — entrada/salida del estimador."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator

from ..detection.geo_validation import is_in_mexico

TariffCategoryStr = Literal["1", "1A", "1B", "1C", "1D", "1E", "1F", "DAC"]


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


class EconomicsPayload(BaseModel):
    annual_savings_mxn: float | None = None
    annual_bill_without_pv_mxn: float | None = None
    annual_bill_with_pv_mxn: float | None = None
    tariff_category: str | None = None
    season_used_for_pricing: str | None = None
    dac_region: str | None = None
    tariff_dataset_source: str | None = None
    note: str | None = None


class EstimateResponse(BaseModel):
    """Respuesta consolidada del estimador."""

    location: dict[str, float]
    pv: PVResultPayload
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
