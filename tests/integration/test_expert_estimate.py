"""Tests integración para POST /v1/expert-estimate — Sprint E2.

Cubre:
- Happy path: 200 con cascada de 6 steps, PR, uncertainty, comparativa.
- Validación de inputs (lat/lon MX, capacity > 0).
- Override de assumptions individual.
- Include_hourly toggle.
- Hash sha256 reproducible.
- Rate limit funciona (smoke).
"""

from __future__ import annotations

from unittest.mock import patch

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from solarscan_mx.api.main import app
from solarscan_mx.pv_calculation.pvwatts_chain import AnnualResult


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def fake_tmy() -> pd.DataFrame:
    """TMY mínimo para que ModelChain corra sin red."""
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


@pytest.fixture
def fake_pvgis_server() -> AnnualResult:
    """Reference PVGIS-server (mock)."""
    return AnnualResult(
        annual_kwh=7000.0,
        specific_yield_kwh_per_kw=1400.0,
        capacity_factor=0.16,
    )


class TestExpertEstimateHappyPath:
    def test_returns_200_con_cascada_6_steps(self, client, fake_tmy, fake_pvgis_server):
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy), \
             patch(
                "solarscan_mx.api.main.simulate_annual_pvgis_server",
                return_value=fake_pvgis_server,
            ):
            r = client.post(
                "/v1/expert-estimate",
                json={
                    "lat": 19.62, "lon": -99.32, "capacity_kw": 5.0,
                    "tilt_deg": 20.0, "azimuth_deg": 180.0,
                },
            )
        assert r.status_code == 200, r.text
        body = r.json()
        # Cascada 6 steps
        assert len(body["losses_waterfall"]) == 6
        steps = [s["step"] for s in body["losses_waterfall"]]
        assert steps[0] == "ghi"
        assert steps[-1] == "ac_final"
        # GHI tiene delta_percent=0
        assert body["losses_waterfall"][0]["delta_percent"] == 0.0
        # PV core
        assert body["pv"]["annual_kwh"] > 0
        assert body["pv"]["specific_yield_kwh_per_kw"] > 0
        assert 0 < body["pv"]["pr_traditional"] <= 1.0
        assert 0 < body["pv"]["pr_weather_corrected"] <= 1.1
        # PR detail
        assert "y_f" in body["pr"]
        assert "y_r" in body["pr"]
        # Uncertainty bands
        assert body["uncertainty"]["p50_kwh"] > body["uncertainty"]["p90_kwh"]
        assert body["uncertainty"]["sigma_total_percent"] > 0
        # Comparativa contra PVGIS
        assert body["comparison_pvgis_server"]["annual_kwh"] == 7000.0
        assert "delta_percent_vs_local" in body["comparison_pvgis_server"]
        # Hash sha256
        assert len(body["case_signature_sha256"]) == 64
        # Citas obligatorias
        assert any("NREL" in c for c in body["sources_citations"])
        assert any("IEC 61724" in c for c in body["sources_citations"])
        assert any("IEA PVPS" in c for c in body["sources_citations"])

    def test_include_hourly_devuelve_501_no_implementado(
        self, client, fake_tmy, fake_pvgis_server
    ):
        """AUDIT-FULL-2026-05-16 bloqueante #1: el campo hourly_data NO debe
        devolver arrays sintéticos de ceros (envenenamiento al experto PV).
        Hasta que la implementación real instrumente pvlib.ModelChain.results,
        el endpoint rechaza el flag con HTTP 501 con mensaje claro.
        """
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy), \
             patch(
                "solarscan_mx.api.main.simulate_annual_pvgis_server",
                return_value=fake_pvgis_server,
            ):
            r = client.post(
                "/v1/expert-estimate",
                json={
                    "lat": 19.62, "lon": -99.32, "capacity_kw": 5.0,
                    "include_hourly": True,
                },
            )
        assert r.status_code == 501
        assert "include_hourly=true" in r.json()["detail"]
        assert "aún no implementado" in r.json()["detail"]

    def test_omit_hourly_devuelve_null(
        self, client, fake_tmy, fake_pvgis_server
    ):
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy), \
             patch(
                "solarscan_mx.api.main.simulate_annual_pvgis_server",
                return_value=fake_pvgis_server,
            ):
            r = client.post(
                "/v1/expert-estimate",
                json={"lat": 19.62, "lon": -99.32, "capacity_kw": 5.0},
            )
        assert r.status_code == 200
        assert r.json()["hourly_data"] is None


class TestExpertEstimateValidation:
    def test_outside_mexico_rejected(self, client):
        r = client.post(
            "/v1/expert-estimate",
            json={"lat": 51.51, "lon": -0.13, "capacity_kw": 5.0},
        )
        assert r.status_code == 422
        assert "fuera de México" in r.json()["detail"]

    def test_capacity_cero_rejected(self, client):
        r = client.post(
            "/v1/expert-estimate",
            json={"lat": 19.62, "lon": -99.32, "capacity_kw": 0},
        )
        assert r.status_code == 422

    def test_transposition_model_invalido_rejected(self, client):
        r = client.post(
            "/v1/expert-estimate",
            json={
                "lat": 19.62, "lon": -99.32, "capacity_kw": 5.0,
                "assumptions": {"transposition_model": "invalido_xyz"},
            },
        )
        assert r.status_code == 422

    def test_soiling_fuera_rango_rejected(self, client):
        r = client.post(
            "/v1/expert-estimate",
            json={
                "lat": 19.62, "lon": -99.32, "capacity_kw": 5.0,
                "assumptions": {"soiling_percent": 50},  # > 30 inválido
            },
        )
        assert r.status_code == 422


class TestExpertEstimateAssumptionsOverride:
    def test_override_transposition_perez(
        self, client, fake_tmy, fake_pvgis_server
    ):
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy), \
             patch(
                "solarscan_mx.api.main.simulate_annual_pvgis_server",
                return_value=fake_pvgis_server,
            ):
            r = client.post(
                "/v1/expert-estimate",
                json={
                    "lat": 19.62, "lon": -99.32, "capacity_kw": 5.0,
                    "assumptions": {"transposition_model": "perez"},
                },
            )
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["assumptions_used"]["transposition_model"] == "perez"
        assert body["engine"]["transposition_model"] == "perez"
        # Cita debe ser de Perez 1990
        poa_step = body["losses_waterfall"][1]
        assert "Perez" in poa_step["source_citation"]

    def test_override_soiling_alto_tijuana(
        self, client, fake_tmy, fake_pvgis_server
    ):
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy), \
             patch(
                "solarscan_mx.api.main.simulate_annual_pvgis_server",
                return_value=fake_pvgis_server,
            ):
            r = client.post(
                "/v1/expert-estimate",
                json={
                    "lat": 32.51, "lon": -117.04, "capacity_kw": 5.0,
                    "assumptions": {"soiling_percent": 5.0},
                },
            )
        assert r.status_code == 200
        assert r.json()["assumptions_used"]["soiling_percent"] == 5.0


class TestExpertEstimateReproducibility:
    def test_mismo_input_produce_mismo_hash(
        self, client, fake_tmy, fake_pvgis_server
    ):
        payload = {
            "lat": 19.62, "lon": -99.32, "capacity_kw": 5.0,
            "assumptions": {"soiling_percent": 3.0, "transposition_model": "perez"},
        }
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy), \
             patch(
                "solarscan_mx.api.main.simulate_annual_pvgis_server",
                return_value=fake_pvgis_server,
            ):
            r1 = client.post("/v1/expert-estimate", json=payload)
            r2 = client.post("/v1/expert-estimate", json=payload)
        assert r1.json()["case_signature_sha256"] == r2.json()["case_signature_sha256"]

    def test_input_distinto_produce_hash_distinto(
        self, client, fake_tmy, fake_pvgis_server
    ):
        base = {"lat": 19.62, "lon": -99.32, "capacity_kw": 5.0}
        alt = {**base, "tilt_deg": 30.0}  # diferente tilt
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy), \
             patch(
                "solarscan_mx.api.main.simulate_annual_pvgis_server",
                return_value=fake_pvgis_server,
            ):
            r1 = client.post("/v1/expert-estimate", json=base)
            r2 = client.post("/v1/expert-estimate", json=alt)
        assert r1.json()["case_signature_sha256"] != r2.json()["case_signature_sha256"]
