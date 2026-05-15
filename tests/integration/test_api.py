"""Tests de integración FastAPI — sin pegarle a PVGIS real (mockeamos get_tmy)."""

from __future__ import annotations

from unittest.mock import patch

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from solarscan_mx.api.main import app


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def fake_tmy() -> pd.DataFrame:
    """TMY mínimo viable para que ModelChain corra sin pegarle a PVGIS."""
    idx = pd.date_range("2020-01-01", periods=8760, freq="h", tz="UTC")
    return pd.DataFrame(
        {
            "ghi": 500.0,
            "dni": 400.0,
            "dhi": 100.0,
            "temp_air": 20.0,
            "wind_speed": 2.0,
        },
        index=idx,
    )


class TestHealth:
    def test_health_ok(self, client):
        r = client.get("/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"


class TestEstimate:
    def test_estimate_in_mexico(self, client, fake_tmy):
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy):
            r = client.post(
                "/estimate",
                json={
                    "lat": 19.62,
                    "lon": -99.32,
                    "capacity_kw": 5.0,
                    "tilt_deg": 20.0,
                    "azimuth_deg": 180.0,
                },
            )
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["pv"]["annual_kwh"] > 0
        assert body["pv"]["specific_yield_kwh_per_kw"] > 0
        assert "lat" in body["location"]

    def test_estimate_outside_mexico_rejected(self, client):
        r = client.post(
            "/estimate",
            json={"lat": 51.51, "lon": -0.13, "capacity_kw": 5.0},
        )
        assert r.status_code == 422
        assert "fuera de México" in r.json()["detail"]

    def test_estimate_invalid_capacity(self, client):
        r = client.post(
            "/estimate",
            json={"lat": 19.62, "lon": -99.32, "capacity_kw": 0},
        )
        assert r.status_code == 422

    def test_estimate_invalid_lat(self, client):
        r = client.post(
            "/estimate",
            json={"lat": 200, "lon": -99.32, "capacity_kw": 5.0},
        )
        assert r.status_code == 422
