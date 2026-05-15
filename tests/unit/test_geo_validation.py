"""Tests para validación geográfica de territorio mexicano."""

from __future__ import annotations

import pytest

from solarscan_mx.detection.bbox import BoundingBox
from solarscan_mx.detection.geo_validation import (
    OutsideMexicoError,
    is_in_mexico,
    validate_bbox_in_mexico,
)


class TestIsInMexico:
    @pytest.mark.parametrize(
        "lat,lon,name",
        [
            (19.65, -99.35, "Nicolás Romero"),
            (19.43, -99.13, "CDMX centro"),
            (20.97, -89.62, "Mérida"),
            (32.51, -117.04, "Tijuana"),
            (16.75, -93.12, "Tuxtla Gutiérrez"),
            (21.16, -86.85, "Cancún"),
        ],
    )
    def test_mexican_cities_inside(self, lat, lon, name):
        assert is_in_mexico(lat, lon), f"{name} debería estar en MX"

    @pytest.mark.parametrize(
        "lat,lon,name",
        [
            (4.71, -74.07, "Bogotá"),
            (40.42, -3.70, "Madrid"),
            (51.51, -0.13, "Londres"),
            (34.05, -118.24, "Los Angeles"),  # fuera por longitud (-118.24 < -118.4)
            (33.50, -112.07, "Phoenix"),  # fuera por latitud
        ],
    )
    def test_foreign_cities_outside(self, lat, lon, name):
        assert not is_in_mexico(lat, lon), f"{name} NO debería estar en MX"


class TestValidateBboxInMexico:
    def test_nicolas_romero_passes(self):
        bbox = BoundingBox(west=-99.36, south=19.62, east=-99.35, north=19.63)
        validate_bbox_in_mexico(bbox)  # no raise

    def test_bogota_raises(self):
        bbox = BoundingBox(west=-74.08, south=4.70, east=-74.07, north=4.71)
        with pytest.raises(OutsideMexicoError, match="fuera de México"):
            validate_bbox_in_mexico(bbox)

    def test_partial_overlap_raises(self):
        # bbox que cruza frontera norte (parte en MX, parte en USA)
        bbox = BoundingBox(west=-117.05, south=32.71, east=-117.04, north=32.73)
        with pytest.raises(OutsideMexicoError):
            validate_bbox_in_mexico(bbox)
