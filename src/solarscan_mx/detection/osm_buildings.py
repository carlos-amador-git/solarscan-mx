"""Wrapper sobre OSMnx para descargar footprints de edificios desde OpenStreetMap.

Reemplaza la dependencia del notebook sunscan-app de archivos GeoJSON locales
con descarga directa parametrizada por bbox.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from ..pv_calculation.upstream_resilience import upstream_retry
from .bbox import BoundingBox
from .geo_validation import validate_bbox_in_mexico

if TYPE_CHECKING:
    import geopandas as gpd

# Tags OSM relevantes para edificaciones residenciales/comerciales con techo.
# 'building=*' captura cualquier valor (residential, commercial, industrial, etc).
BUILDING_TAGS = {"building": True}


def fetch_buildings(bbox: BoundingBox, validate_mexico: bool = True) -> gpd.GeoDataFrame:
    """Descarga footprints de edificios desde OSM dentro del bbox.

    Args:
        bbox: BoundingBox validado (rangos + área máx).
        validate_mexico: si True, rechaza bbox fuera de México continental.

    Returns:
        GeoDataFrame con columnas geometry + atributos OSM (building, levels, etc).

    Raises:
        OutsideMexicoError: si validate_mexico=True y bbox no está en MX.
        RuntimeError: si OSM no devuelve resultados (puede ser zona sin mapeo).
    """
    if validate_mexico:
        validate_bbox_in_mexico(bbox)

    import osmnx as ox

    @upstream_retry("overpass_osm")
    def _fetch():
        # OSMnx 2.x: features_from_bbox usa firma posicional (north, south, east, west)
        # pero acepta tuple bbox=(left, bottom, right, top) en versiones recientes.
        return ox.features_from_bbox(
            bbox=(bbox.west, bbox.south, bbox.east, bbox.north),
            tags=BUILDING_TAGS,
        )

    gdf = _fetch()

    if gdf.empty:
        raise RuntimeError(
            f"OSM no devolvió edificios en bbox {bbox.as_list()}. "
            "Verifica que la zona esté mapeada en OpenStreetMap."
        )

    # Filtrar a polígonos (descarta nodos puntuales con tag building).
    gdf = gdf[gdf.geometry.type.isin(["Polygon", "MultiPolygon"])].copy()

    return gdf
