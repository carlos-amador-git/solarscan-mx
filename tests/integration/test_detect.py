"""Tests del endpoint /detect y módulos detection/cache + detection/detect.

Cero pegan a Overpass: mockean `fetch_buildings`. Cero secrets. Reproducible.
"""

from __future__ import annotations

from pathlib import Path
from unittest.mock import patch

import geopandas as gpd
import pytest
from fastapi.testclient import TestClient
from shapely.geometry import Polygon

from solarscan_mx.api.main import app
from solarscan_mx.detection.bbox import BoundingBox
from solarscan_mx.detection.cache import (
    get_cache_path,
    normalize_bbox_key,
    read_cache,
    write_cache,
)
from solarscan_mx.detection.detect import (
    DetectionEmptyError,
    detect_buildings,
)


# ---------------------------------------------------------------------------
# Helpers: GeoDataFrame sintético en Nicolás Romero (lat 19.62, lon -99.32)
# ---------------------------------------------------------------------------
def _square_at(lat: float, lon: float, side_deg: float) -> Polygon:
    """Cuadrado pequeño centrado en (lat, lon). side_deg en grados."""
    h = side_deg / 2
    return Polygon([
        (lon - h, lat - h),
        (lon + h, lat - h),
        (lon + h, lat + h),
        (lon - h, lat + h),
    ])


def _make_gdf_3_houses_1_shed() -> gpd.GeoDataFrame:
    """3 casas grandes (~120 m²) + 1 caseta chica (~20 m²) en Nicolás Romero."""
    # 0.0001° ≈ 11 m → cuadrado ~121 m²
    # 0.00004° ≈ 4.4 m → cuadrado ~19 m²
    geoms = [
        _square_at(19.620, -99.320, 0.0001),  # casa 1
        _square_at(19.621, -99.321, 0.0001),  # casa 2
        _square_at(19.622, -99.322, 0.0001),  # casa 3
        _square_at(19.623, -99.323, 0.00004),  # caseta chica
    ]
    return gpd.GeoDataFrame(
        {"building": ["yes"] * 4, "geometry": geoms},
        crs="EPSG:4326",
    )


def _make_gdf_empty() -> gpd.GeoDataFrame:
    return gpd.GeoDataFrame({"building": [], "geometry": []}, geometry="geometry", crs="EPSG:4326")


# ---------------------------------------------------------------------------
# Tests del módulo cache
# ---------------------------------------------------------------------------
class TestCacheNormalization:
    def test_same_bbox_same_key(self):
        k1 = normalize_bbox_key(-99.3201, 19.6201, -99.3199, 19.6203)
        k2 = normalize_bbox_key(-99.3201, 19.6201, -99.3199, 19.6203)
        assert k1 == k2

    def test_jitter_below_4_decimals_same_key(self):
        # Diferencia <0.0001° → debe colapsar (Gemini gap a)
        k1 = normalize_bbox_key(-99.32011, 19.62011, -99.31989, 19.62031)
        k2 = normalize_bbox_key(-99.32014, 19.62014, -99.31987, 19.62034)
        assert k1 == k2

    def test_jitter_above_4_decimals_different_key(self):
        k1 = normalize_bbox_key(-99.3201, 19.6201, -99.3199, 19.6203)
        k2 = normalize_bbox_key(-99.3211, 19.6211, -99.3189, 19.6213)
        assert k1 != k2


class TestCacheRoundtrip:
    def test_write_then_read(self, tmp_path: Path):
        path = tmp_path / "test.json"
        payload = {"polygons": [], "total_area_m2": 0.0}
        assert write_cache(path, payload) is True
        assert read_cache(path) == payload

    def test_read_missing_returns_none(self, tmp_path: Path):
        assert read_cache(tmp_path / "nope.json") is None

    def test_read_expired_returns_none(self, tmp_path: Path):
        path = tmp_path / "test.json"
        write_cache(path, {"a": 1})
        # TTL 0 → todo expirado
        assert read_cache(path, ttl_seconds=0) is None

    def test_read_corrupt_returns_none(self, tmp_path: Path):
        path = tmp_path / "test.json"
        path.write_text("not json {")
        assert read_cache(path) is None

    def test_write_creates_parent_dirs(self, tmp_path: Path):
        path = tmp_path / "deep" / "nested" / "f.json"
        assert write_cache(path, {"a": 1}) is True
        assert path.is_file()


# ---------------------------------------------------------------------------
# Tests de detect_buildings
# ---------------------------------------------------------------------------
class TestDetectBuildings:
    @pytest.fixture
    def bbox(self) -> BoundingBox:
        return BoundingBox(west=-99.330, south=19.615, east=-99.310, north=19.630)

    @pytest.fixture
    def cache_dir(self, tmp_path: Path) -> Path:
        return tmp_path / "cache"

    def test_happy_path_areas(self, bbox: BoundingBox, cache_dir: Path):
        with patch(
            "solarscan_mx.detection.detect.fetch_buildings",
            return_value=_make_gdf_3_houses_1_shed(),
        ):
            result = detect_buildings(bbox, cache_dir=cache_dir)

        assert len(result["polygons"]) == 4
        assert result["count_above_50m2"] == 3  # solo las 3 casas, no la caseta
        assert result["total_area_m2"] > result["usable_area_m2"]
        assert result["cache_hit"] is False

    def test_caches_and_hits_on_second_call(self, bbox: BoundingBox, cache_dir: Path):
        gdf = _make_gdf_3_houses_1_shed()
        # Contador de llamadas reales a Overpass
        call_count = {"n": 0}

        def _counting_fetch(b):
            call_count["n"] += 1
            return gdf

        with patch("solarscan_mx.detection.detect.fetch_buildings", side_effect=_counting_fetch):
            r1 = detect_buildings(bbox, cache_dir=cache_dir)
            r2 = detect_buildings(bbox, cache_dir=cache_dir)

        assert call_count["n"] == 1, "Cache debió evitar 2da llamada Overpass"
        assert r1["cache_hit"] is False
        assert r2["cache_hit"] is True
        assert r1["polygons"] == r2["polygons"]

    def test_jittered_bbox_hits_same_cache(self, cache_dir: Path):
        # Dos bboxes que difieren <0.0001° debe ir al mismo cache
        bbox1 = BoundingBox(west=-99.32011, south=19.61511, east=-99.31099, north=19.62901)
        bbox2 = BoundingBox(west=-99.32013, south=19.61513, east=-99.31097, north=19.62903)

        gdf = _make_gdf_3_houses_1_shed()
        call_count = {"n": 0}

        def _counting_fetch(b):
            call_count["n"] += 1
            return gdf

        with patch("solarscan_mx.detection.detect.fetch_buildings", side_effect=_counting_fetch):
            detect_buildings(bbox1, cache_dir=cache_dir)
            detect_buildings(bbox2, cache_dir=cache_dir)

        assert call_count["n"] == 1, "Bboxes con jitter <0.0001° deben colapsar a 1 fetch"

    def test_empty_gdf_raises_detection_empty(self, bbox: BoundingBox, cache_dir: Path):
        with patch(
            "solarscan_mx.detection.detect.fetch_buildings",
            return_value=_make_gdf_empty(),
        ), pytest.raises(DetectionEmptyError, match="no encontró"):
            detect_buildings(bbox, cache_dir=cache_dir, use_cache=False)

    def test_runtime_error_from_osm_wraps_to_empty(self, bbox: BoundingBox, cache_dir: Path):
        with patch(
            "solarscan_mx.detection.detect.fetch_buildings",
            side_effect=RuntimeError("OSM no devolvió"),
        ), pytest.raises(DetectionEmptyError, match="no encontró"):
            detect_buildings(bbox, cache_dir=cache_dir, use_cache=False)

    def test_use_cache_false_skips_cache(self, bbox: BoundingBox, cache_dir: Path):
        gdf = _make_gdf_3_houses_1_shed()
        call_count = {"n": 0}

        def _counting_fetch(b):
            call_count["n"] += 1
            return gdf

        with patch("solarscan_mx.detection.detect.fetch_buildings", side_effect=_counting_fetch):
            detect_buildings(bbox, cache_dir=cache_dir, use_cache=False)
            detect_buildings(bbox, cache_dir=cache_dir, use_cache=False)

        assert call_count["n"] == 2


# ---------------------------------------------------------------------------
# Tests del endpoint /detect
# ---------------------------------------------------------------------------
class TestEndpointDetect:
    @pytest.fixture
    def client(self) -> TestClient:
        return TestClient(app)

    def _bbox_payload(self, west=-99.330, south=19.615, east=-99.310, north=19.630):
        return {"bbox": {"west": west, "south": south, "east": east, "north": north}}

    def test_happy_path(self, client: TestClient):
        with patch(
            "solarscan_mx.api.main.detect_buildings",
            return_value={
                "polygons": [
                    {"area_m2": 120.5, "centroid_lat": 19.62, "centroid_lon": -99.32},
                    {"area_m2": 18.0, "centroid_lat": 19.621, "centroid_lon": -99.321},
                ],
                "total_area_m2": 138.5,
                "usable_area_m2": 120.5,
                "count_above_50m2": 1,
                "cache_hit": False,
            },
        ):
            r = client.post("/detect", json=self._bbox_payload())
        assert r.status_code == 200, r.text
        body = r.json()
        assert len(body["polygons"]) == 2
        assert body["count_above_50m2"] == 1
        assert body["total_area_m2"] == 138.5

    def test_invalid_bbox_returns_422(self, client: TestClient):
        # west > east → falla en BoundingBox.__post_init__
        r = client.post(
            "/detect",
            json={"bbox": {"west": -99.30, "south": 19.61, "east": -99.32, "north": 19.62}},
        )
        assert r.status_code == 422

    def test_outside_mexico_returns_422(self, client: TestClient):
        # Bbox en La Habana (Cuba) — lon -82 > lon_max MX -86.7
        r = client.post(
            "/detect",
            json={"bbox": {"west": -82.4, "south": 23.1, "east": -82.39, "north": 23.11}},
        )
        assert r.status_code == 422
        assert "México" in r.json()["detail"]

    def test_empty_returns_422(self, client: TestClient):
        from solarscan_mx.detection.detect import DetectionEmptyError

        with patch(
            "solarscan_mx.api.main.detect_buildings",
            side_effect=DetectionEmptyError("zona sin mapeo"),
        ):
            r = client.post("/detect", json=self._bbox_payload())
        assert r.status_code == 422
        assert "sin mapeo" in r.json()["detail"]

    def test_pydantic_validation_lat_out_of_range(self, client: TestClient):
        r = client.post(
            "/detect",
            json={"bbox": {"west": -99.32, "south": 95.0, "east": -99.31, "north": 99.0}},
        )
        assert r.status_code == 422


def test_get_cache_path_uses_default_when_none():
    """`get_cache_path` con base=None usa CACHE_DIR_DEFAULT."""
    p = get_cache_path(-99.32, 19.62, -99.31, 19.63)
    assert ".cache/solarscan-mx/overpass" in str(p)
