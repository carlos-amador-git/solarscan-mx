"""BoundingBox con validación. Reemplaza el NamedTuple sin validación de sunscan-app."""

from __future__ import annotations

from dataclasses import dataclass

# Hard caps to prevent abuse / OOM (Gemini P0)
MAX_AREA_KM2 = 4.0  # ~2 km × 2 km — cubre una colonia completa


@dataclass(frozen=True)
class BoundingBox:
    """Bounding box geográfico WGS84 (lat/lon).

    Convención: west < east, south < north. No soporta cruce antimeridiano.
    """

    west: float
    south: float
    east: float
    north: float

    def __post_init__(self) -> None:
        if not (-180 <= self.west <= 180):
            raise ValueError(f"west fuera de rango [-180, 180]: {self.west}")
        if not (-180 <= self.east <= 180):
            raise ValueError(f"east fuera de rango [-180, 180]: {self.east}")
        if not (-90 <= self.south <= 90):
            raise ValueError(f"south fuera de rango [-90, 90]: {self.south}")
        if not (-90 <= self.north <= 90):
            raise ValueError(f"north fuera de rango [-90, 90]: {self.north}")
        if self.west >= self.east:
            raise ValueError(f"west ({self.west}) debe ser menor que east ({self.east})")
        if self.south >= self.north:
            raise ValueError(f"south ({self.south}) debe ser menor que north ({self.north})")
        if self.area_km2() > MAX_AREA_KM2:
            raise ValueError(
                f"bbox demasiado grande: {self.area_km2():.2f} km² > "
                f"{MAX_AREA_KM2} km² máximo permitido"
            )

    def area_km2(self) -> float:
        """Área aproximada en km² (asume superficie esférica simple)."""
        from math import cos, radians

        lat_mid = (self.south + self.north) / 2
        height_km = (self.north - self.south) * 111.0
        width_km = (self.east - self.west) * 111.0 * cos(radians(lat_mid))
        return abs(width_km * height_km)

    def as_list(self) -> list[float]:
        """Compatibilidad con interfaces que esperan [west, south, east, north]."""
        return [self.west, self.south, self.east, self.north]

    def center(self) -> tuple[float, float]:
        """Centroide aproximado (lat, lon)."""
        return ((self.south + self.north) / 2, (self.west + self.east) / 2)
