"""Tests para métricas IoU/F1 con polígonos sintéticos en CRS proyectado UTM 14N."""

from __future__ import annotations

import geopandas as gpd
import pytest
from shapely.geometry import Polygon

from solarscan_mx.calibration.metrics import evaluate_detection

# UTM 14N (México central, EPSG:32614) — coordenadas en metros
UTM_14N = "EPSG:32614"


def _make_gdf(polygons: list[Polygon]) -> gpd.GeoDataFrame:
    return gpd.GeoDataFrame({"geometry": polygons}, crs=UTM_14N)


class TestEvaluateDetection:
    def test_perfect_match(self):
        squares = [
            Polygon([(0, 0), (10, 0), (10, 10), (0, 10)]),
            Polygon([(20, 20), (30, 20), (30, 30), (20, 30)]),
        ]
        m = evaluate_detection(_make_gdf(squares), _make_gdf(squares))
        assert m.precision == 1.0
        assert m.recall == 1.0
        assert m.f1 == 1.0
        assert m.iou_mean == pytest.approx(1.0)
        assert m.true_positives == 2
        assert m.false_positives == 0
        assert m.false_negatives == 0

    def test_partial_overlap_above_threshold(self):
        # Polígonos solapados al ~64% (8x8 en común sobre union ~12.5)
        pred = [Polygon([(0, 0), (10, 0), (10, 10), (0, 10)])]
        gt = [Polygon([(2, 2), (12, 2), (12, 12), (2, 12)])]
        m = evaluate_detection(_make_gdf(pred), _make_gdf(gt), iou_threshold=0.4)
        assert m.true_positives == 1
        assert 0.4 < m.iou_mean < 1.0

    def test_no_overlap(self):
        pred = [Polygon([(0, 0), (10, 0), (10, 10), (0, 10)])]
        gt = [Polygon([(100, 100), (110, 100), (110, 110), (100, 110)])]
        m = evaluate_detection(_make_gdf(pred), _make_gdf(gt))
        assert m.true_positives == 0
        assert m.false_positives == 1
        assert m.false_negatives == 1
        assert m.f1 == 0.0

    def test_extra_predictions_count_as_fp(self):
        gt = [Polygon([(0, 0), (10, 0), (10, 10), (0, 10)])]
        pred = gt + [Polygon([(50, 50), (60, 50), (60, 60), (50, 60)])]  # extra
        m = evaluate_detection(_make_gdf(pred), _make_gdf(gt))
        assert m.true_positives == 1
        assert m.false_positives == 1
        assert m.false_negatives == 0
        assert m.precision == 0.5
        assert m.recall == 1.0

    def test_missed_predictions_count_as_fn(self):
        pred = [Polygon([(0, 0), (10, 0), (10, 10), (0, 10)])]
        gt = pred + [Polygon([(50, 50), (60, 50), (60, 60), (50, 60)])]  # extra
        m = evaluate_detection(_make_gdf(pred), _make_gdf(gt))
        assert m.true_positives == 1
        assert m.false_negatives == 1
        assert m.recall == 0.5

    def test_geographic_crs_raises(self):
        wgs84 = "EPSG:4326"
        poly = Polygon([(0, 0), (1, 0), (1, 1), (0, 1)])
        a = gpd.GeoDataFrame({"geometry": [poly]}, crs=wgs84)
        b = gpd.GeoDataFrame({"geometry": [poly]}, crs=wgs84)
        with pytest.raises(ValueError, match="CRS proyectado"):
            evaluate_detection(a, b)

    def test_crs_mismatch_raises(self):
        poly = Polygon([(0, 0), (1, 0), (1, 1), (0, 1)])
        a = gpd.GeoDataFrame({"geometry": [poly]}, crs="EPSG:32614")
        b = gpd.GeoDataFrame({"geometry": [poly]}, crs="EPSG:32615")
        with pytest.raises(ValueError, match="CRS mismatch"):
            evaluate_detection(a, b)
