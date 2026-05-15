"""Tests para BoundingBox: validación de rangos y área."""

from __future__ import annotations

import pytest

from solarscan_mx.detection.bbox import MAX_AREA_KM2, BoundingBox


class TestBoundingBoxValidation:
    def test_valid_bbox_constructs(self):
        bbox = BoundingBox(west=-99.40, south=19.60, east=-99.39, north=19.61)
        assert bbox.west == -99.40
        assert bbox.center() == pytest.approx((19.605, -99.395))

    def test_west_out_of_range_raises(self):
        with pytest.raises(ValueError, match="west fuera de rango"):
            BoundingBox(west=-181, south=19, east=-99, north=20)

    def test_east_out_of_range_raises(self):
        with pytest.raises(ValueError, match="east fuera de rango"):
            BoundingBox(west=-99, south=19, east=181, north=20)

    def test_south_out_of_range_raises(self):
        with pytest.raises(ValueError, match="south fuera de rango"):
            BoundingBox(west=-99.4, south=-91, east=-99.3, north=19.7)

    def test_north_out_of_range_raises(self):
        with pytest.raises(ValueError, match="north fuera de rango"):
            BoundingBox(west=-99.4, south=19.6, east=-99.3, north=91)

    def test_west_not_less_than_east_raises(self):
        with pytest.raises(ValueError, match="debe ser menor que east"):
            BoundingBox(west=-99.3, south=19.6, east=-99.4, north=19.7)

    def test_south_not_less_than_north_raises(self):
        with pytest.raises(ValueError, match="debe ser menor que north"):
            BoundingBox(west=-99.4, south=19.7, east=-99.3, north=19.6)

    def test_area_above_max_raises(self):
        # ~3° x 3° en lat 20 ≈ ~95k km²
        with pytest.raises(ValueError, match="bbox demasiado grande"):
            BoundingBox(west=-100, south=19, east=-97, north=22)

    def test_area_at_limit_passes(self):
        # bbox pequeño bien por debajo de 4 km²
        bbox = BoundingBox(west=-99.31, south=19.61, east=-99.30, north=19.62)
        assert bbox.area_km2() < MAX_AREA_KM2


class TestBoundingBoxMethods:
    def test_as_list_order(self):
        bbox = BoundingBox(west=-99.40, south=19.60, east=-99.39, north=19.61)
        assert bbox.as_list() == [-99.40, 19.60, -99.39, 19.61]

    def test_center_midpoint(self):
        bbox = BoundingBox(west=-99.400, south=19.600, east=-99.382, north=19.618)
        lat, lon = bbox.center()
        assert lat == pytest.approx(19.609)
        assert lon == pytest.approx(-99.391)

    def test_area_km2_positive(self):
        bbox = BoundingBox(west=-99.31, south=19.61, east=-99.30, north=19.62)
        assert bbox.area_km2() > 0

    def test_immutable(self):
        from dataclasses import FrozenInstanceError

        bbox = BoundingBox(west=-99.40, south=19.60, east=-99.39, north=19.61)
        with pytest.raises(FrozenInstanceError):
            bbox.west = 0  # type: ignore[misc]
