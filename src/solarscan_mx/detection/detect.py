"""Wrapper público de detección: OSM + cache + cómputo de áreas.

Une `osm_buildings.fetch_buildings` con `cache.py` y agrega cálculo de área
en metros (proyección México ITRF2008 EPSG:6372) más segmentación por
"techo aprovechable" (≥ 50 m²).
"""

from __future__ import annotations

from pathlib import Path
from typing import TypedDict

from .bbox import BoundingBox
from .cache import get_cache_path, read_cache, write_cache
from .osm_buildings import fetch_buildings

# Umbral mínimo para considerar una azotea "aprovechable" para PV.
# Empíricamente: para 5 kWp se necesitan ~30 m² de panel. 50 m² da margen
# para sombras, ductos y orientación no-óptima.
MIN_USABLE_AREA_M2 = 50.0

# CRS proyectado para México: ITRF2008 / Lambertian Conformal Conic México
# (EPSG:6372). Áreas en m² lineales.
MEXICO_PROJECTED_CRS = "EPSG:6372"


class DetectionResult(TypedDict):
    polygons: list[dict]
    total_area_m2: float
    usable_area_m2: float
    count_above_50m2: int
    cache_hit: bool


class DetectionEmptyError(Exception):
    """OSM no devolvió edificios para el bbox solicitado."""


def _compute_polygon_payloads(gdf) -> list[dict]:
    """Proyecta a CRS métrico y calcula área + centroide de cada polígono.

    Centroide se calcula sobre el CRS proyectado (EPSG:6372) para evitar
    warning de geopandas sobre operaciones de centroide en CRS geográfico.
    Luego se reproyecta a WGS84 (EPSG:4326) para que sea lat/lon usable
    por el frontend.
    """
    projected = gdf.to_crs(MEXICO_PROJECTED_CRS)
    areas = projected.geometry.area  # m² en CRS proyectado
    # Calcular centroide en CRS proyectado (correcto matemáticamente),
    # luego reproyectar a WGS84 para entregar lat/lon al frontend.
    centroids_wgs84 = projected.geometry.centroid.to_crs("EPSG:4326")
    payloads: list[dict] = []
    for area, centroid in zip(areas, centroids_wgs84, strict=True):
        payloads.append(
            {
                "area_m2": float(round(float(area), 1)),
                "centroid_lat": float(round(float(centroid.y), 6)),
                "centroid_lon": float(round(float(centroid.x), 6)),
            }
        )
    return payloads


def detect_buildings(
    bbox: BoundingBox,
    *,
    use_cache: bool = True,
    cache_dir: Path | None = None,
) -> DetectionResult:
    """Detecta edificios en `bbox` y calcula áreas total + aprovechable.

    Raises:
        DetectionEmptyError: si OSM no encontró polígonos (zona sin mapeo).
    """
    cache_path = get_cache_path(
        bbox.west, bbox.south, bbox.east, bbox.north, base=cache_dir
    )
    if use_cache:
        cached = read_cache(cache_path)
        if cached is not None:
            cached_with_hit: DetectionResult = {**cached, "cache_hit": True}  # type: ignore[typeddict-item]
            return cached_with_hit

    try:
        gdf = fetch_buildings(bbox)
    except RuntimeError as e:
        raise DetectionEmptyError(
            f"OSM no encontró edificios mapeados en esta zona. {e}"
        ) from e

    if gdf.empty:
        raise DetectionEmptyError("OSM no encontró edificios mapeados en esta zona.")

    polygons = _compute_polygon_payloads(gdf)
    if not polygons:
        raise DetectionEmptyError(
            "OSM devolvió features pero ningún polígono utilizable."
        )

    total_area = round(sum(p["area_m2"] for p in polygons), 1)
    usable = [p for p in polygons if p["area_m2"] >= MIN_USABLE_AREA_M2]
    usable_area = round(sum(p["area_m2"] for p in usable), 1)

    result: DetectionResult = {
        "polygons": polygons,
        "total_area_m2": total_area,
        "usable_area_m2": usable_area,
        "count_above_50m2": len(usable),
        "cache_hit": False,
    }

    if use_cache:
        # Cachear sin el flag cache_hit (siempre debe ser True al leer)
        to_cache = {k: v for k, v in result.items() if k != "cache_hit"}
        write_cache(cache_path, to_cache)

    return result
