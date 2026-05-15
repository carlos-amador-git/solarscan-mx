"""Validación geográfica para territorio mexicano.

Rechaza bbox fuera de México continental antes de gastar cuota OSM/PVGIS.
Reemplaza la ausencia total de validación geográfica en sunscan-app.
"""

from __future__ import annotations

from .bbox import BoundingBox

# México continental (incluye Baja California e islas adyacentes).
# Fuente: INEGI Marco Geoestadístico Nacional 2020 — extremos territoriales.
# Excluye islas Revillagigedo y Guadalupe (fuera de scope MVP).
MX_CONTINENTAL = {
    "lat_min": 14.5,   # Frontera sur (Chiapas/Guatemala)
    "lat_max": 32.72,  # Frontera norte (Tijuana/San Diego)
    "lon_min": -118.4,  # Baja California oeste
    "lon_max": -86.7,   # Quintana Roo este
}


class OutsideMexicoError(ValueError):
    """Bbox cae fuera de México continental."""


def is_in_mexico(lat: float, lon: float) -> bool:
    """Punto dentro del rectángulo de México continental."""
    return (
        MX_CONTINENTAL["lat_min"] <= lat <= MX_CONTINENTAL["lat_max"]
        and MX_CONTINENTAL["lon_min"] <= lon <= MX_CONTINENTAL["lon_max"]
    )


def validate_bbox_in_mexico(bbox: BoundingBox) -> None:
    """Valida que TODO el bbox quede dentro de México continental.

    Raises:
        OutsideMexicoError: si cualquier esquina cae fuera.
    """
    corners = [
        (bbox.south, bbox.west),
        (bbox.south, bbox.east),
        (bbox.north, bbox.west),
        (bbox.north, bbox.east),
    ]
    for lat, lon in corners:
        if not is_in_mexico(lat, lon):
            raise OutsideMexicoError(
                f"bbox fuera de México continental: esquina ({lat}, {lon}) "
                f"no está en lat [{MX_CONTINENTAL['lat_min']}, {MX_CONTINENTAL['lat_max']}], "
                f"lon [{MX_CONTINENTAL['lon_min']}, {MX_CONTINENTAL['lon_max']}]"
            )
