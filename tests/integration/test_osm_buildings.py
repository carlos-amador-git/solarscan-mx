"""Test E2E: descarga OSM en Nicolás Romero (zona piloto).

Marcado como `remote_data` — requiere acceso a Overpass API.
Excluir en CI rápido con: pytest -m 'not remote_data'.
"""

from __future__ import annotations

import pytest

from solarscan_mx.detection.bbox import BoundingBox
from solarscan_mx.detection.geo_validation import OutsideMexicoError
from solarscan_mx.detection.osm_buildings import fetch_buildings


@pytest.mark.remote_data
@pytest.mark.slow
def test_fetch_nicolas_romero():
    """Descarga real de un bloque pequeño en Nicolás Romero, EdoMéx."""
    bbox = BoundingBox(west=-99.328, south=19.625, east=-99.318, north=19.635)
    gdf = fetch_buildings(bbox)

    assert len(gdf) > 0, "Nicolás Romero debe tener edificios mapeados en OSM"
    assert "geometry" in gdf.columns
    assert all(gdf.geometry.type.isin(["Polygon", "MultiPolygon"]))


def test_fetch_rejects_bogota():
    """Validación geográfica bloquea zona fuera de México antes de pegarle a OSM."""
    bbox = BoundingBox(west=-74.08, south=4.70, east=-74.07, north=4.71)
    with pytest.raises(OutsideMexicoError):
        fetch_buildings(bbox)
