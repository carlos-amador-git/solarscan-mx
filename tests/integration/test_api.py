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


def test_cors_allows_localhost_dev(client: TestClient) -> None:
    """El origen de dev (localhost:3000) recibe el header CORS."""
    r = client.options(
        "/estimate",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert r.headers.get("access-control-allow-origin") == "http://localhost:3000"


def test_cors_allows_vercel_preview_via_regex(client: TestClient) -> None:
    """Caveat #6: un preview deployment de Vercel (subdominio con hash) pasa
    CORS vía allow_origin_regex, sin estar listado explícitamente."""
    preview = "https://solarscan-lgnp18lm9-marxs-projects-bb530f2b.vercel.app"
    r = client.options(
        "/estimate",
        headers={
            "Origin": preview,
            "Access-Control-Request-Method": "POST",
        },
    )
    assert r.headers.get("access-control-allow-origin") == preview


def test_cors_rejects_unknown_origin(client: TestClient) -> None:
    """Un origen ajeno no recibe el header CORS (no está en allowlist ni regex)."""
    r = client.options(
        "/estimate",
        headers={
            "Origin": "https://evil.example.com",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert r.headers.get("access-control-allow-origin") is None


def test_cors_rejects_malicious_suffix(client: TestClient) -> None:
    """Suffix injection: un origen que usa el patrón de preview como PREFIJO
    pero añade un sufijo malicioso NO debe pasar CORS. Regresión del bug
    detectado en peer review (regex sin ancla `$`)."""
    preview_evil = (
        "https://solarscan-lgnp18lm9-marxs-projects-bb530f2b.vercel.app.evil.com"
    )
    r = client.options(
        "/estimate",
        headers={
            "Origin": preview_evil,
            "Access-Control-Request-Method": "POST",
        },
    )
    assert r.headers.get("access-control-allow-origin") is None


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


class TestSprintA1Outputs:
    """Sprint A1 — response trae system + investment siempre, payback si hay ahorro."""

    def test_response_incluye_system_recommendation(self, client, fake_tmy):
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy):
            r = client.post(
                "/estimate",
                json={"lat": 19.62, "lon": -99.32, "capacity_kw": 5.0},
            )
        assert r.status_code == 200, r.text
        body = r.json()
        assert "system" in body
        sys_payload = body["system"]
        # 5 kWp / 550 W ≈ 9.09 → 10 paneles
        assert sys_payload["panels_recommended"] == 10
        assert sys_payload["panel_watts_assumed"] == 550
        assert "Tier-1" in sys_payload["source"]

    def test_response_incluye_investment_range(self, client, fake_tmy):
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy):
            r = client.post(
                "/estimate",
                json={"lat": 19.62, "lon": -99.32, "capacity_kw": 5.0},
            )
        body = r.json()
        inv = body["investment"]
        assert inv["low_mxn"] == 85_000.0  # 5 * 17,000
        assert inv["high_mxn"] == 140_000.0  # 5 * 28,000
        assert inv["low_mxn"] < inv["mid_mxn"] < inv["high_mxn"]
        # Source debe citar al menos ANES
        assert "ANES" in inv["source"]

    def test_payback_null_sin_savings(self, client, fake_tmy):
        """Sin annual_consumption_kwh ni tariff_category → economics.note pero no payback."""
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy):
            r = client.post(
                "/estimate",
                json={"lat": 19.62, "lon": -99.32, "capacity_kw": 5.0},
            )
        body = r.json()
        assert body["payback"] is None
        assert body["economics"]["annual_savings_mxn"] is None

    def test_payback_se_calcula_si_hay_savings(self, client, fake_tmy):
        """Con consumo y tarifa: economics calcula ahorro y payback aparece."""
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy):
            r = client.post(
                "/estimate",
                json={
                    "lat": 19.62,
                    "lon": -99.32,
                    "capacity_kw": 5.0,
                    "annual_consumption_kwh": 7000.0,
                    "tariff_category": "1",
                },
            )
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["payback"] is not None
        # Payback debe ser razonable (entre 1 y 30 años para sistemas viables)
        pb = body["payback"]
        assert 1.0 < pb["payback_years_low"] < pb["payback_years_high"] < 30.0
        assert "simple" in pb["note"].lower()


class TestSprintD2ObservedRate:
    """Sprint D2 — observed_mxn_per_kwh override (BLOCKER 5 Camino D)."""

    def test_observed_rate_calcula_ahorro_plano(self, client, fake_tmy):
        """Con observed_mxn_per_kwh, economics usa tarifa plana — no dataset."""
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy):
            r = client.post(
                "/estimate",
                json={
                    "lat": 19.62,
                    "lon": -99.32,
                    "capacity_kw": 5.0,
                    "annual_consumption_kwh": 7000.0,
                    "observed_mxn_per_kwh": 1.2,
                },
            )
        assert r.status_code == 200, r.text
        body = r.json()
        eco = body["economics"]
        # bill_without = 7000 * 1.2 = 8400
        assert eco["annual_bill_without_pv_mxn"] == pytest.approx(8400.0)
        # tariff_dataset_source debe indicar observed_rate
        assert "observed_rate" in eco["tariff_dataset_source"]
        assert "1.2000" in eco["tariff_dataset_source"]

    def test_observed_rate_prevalece_sobre_tariff_category(self, client, fake_tmy):
        """Si se envían ambos, observed_mxn_per_kwh tiene prioridad."""
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy):
            r = client.post(
                "/estimate",
                json={
                    "lat": 19.62,
                    "lon": -99.32,
                    "capacity_kw": 5.0,
                    "annual_consumption_kwh": 7000.0,
                    "tariff_category": "1",
                    "observed_mxn_per_kwh": 2.5,
                },
            )
        body = r.json()
        eco = body["economics"]
        # 7000 * 2.5 = 17500
        assert eco["annual_bill_without_pv_mxn"] == pytest.approx(17500.0)
        assert "observed_rate" in eco["tariff_dataset_source"]

    def test_observed_rate_negativa_rechaza(self, client, fake_tmy):
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy):
            r = client.post(
                "/estimate",
                json={
                    "lat": 19.62,
                    "lon": -99.32,
                    "capacity_kw": 5.0,
                    "annual_consumption_kwh": 7000.0,
                    "observed_mxn_per_kwh": -1,
                },
            )
        assert r.status_code == 422

    def test_observed_rate_extrema_rechaza(self, client, fake_tmy):
        """Tarifa absurda (>20 MXN/kWh) sugiere error de input."""
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy):
            r = client.post(
                "/estimate",
                json={
                    "lat": 19.62,
                    "lon": -99.32,
                    "capacity_kw": 5.0,
                    "annual_consumption_kwh": 7000.0,
                    "observed_mxn_per_kwh": 100,
                },
            )
        assert r.status_code == 422


class TestSprintB2Financial:
    """Sprint B2 — NPV/IRR aparece cuando el usuario envía `financial`."""

    def test_financial_null_si_no_se_solicita(self, client, fake_tmy):
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy):
            r = client.post(
                "/estimate",
                json={
                    "lat": 19.62,
                    "lon": -99.32,
                    "capacity_kw": 5.0,
                    "annual_consumption_kwh": 7000.0,
                    "tariff_category": "1",
                },
            )
        body = r.json()
        assert body["financial"] is None

    def test_financial_se_calcula_con_defaults(self, client, fake_tmy):
        """Enviar `{}` activa defaults y devuelve payload completo."""
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy):
            r = client.post(
                "/estimate",
                json={
                    "lat": 19.62,
                    "lon": -99.32,
                    "capacity_kw": 5.0,
                    "annual_consumption_kwh": 7000.0,
                    "tariff_category": "1",
                    "financial": {},
                },
            )
        assert r.status_code == 200, r.text
        body = r.json()
        fin = body["financial"]
        assert fin is not None
        assert "npv_mxn" in fin
        assert fin["discount_rate_used"] == 0.10  # default
        assert fin["system_lifetime_years_used"] == 25
        assert "Banxico" in fin["source"]

    def test_financial_inputs_personalizados(self, client, fake_tmy):
        """El usuario puede sobrescribir cada default."""
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy):
            r = client.post(
                "/estimate",
                json={
                    "lat": 19.62,
                    "lon": -99.32,
                    "capacity_kw": 5.0,
                    "annual_consumption_kwh": 7000.0,
                    "tariff_category": "1",
                    "financial": {
                        "discount_rate": 0.08,
                        "system_lifetime_years": 20,
                    },
                },
            )
        body = r.json()
        fin = body["financial"]
        assert fin["discount_rate_used"] == 0.08
        assert fin["system_lifetime_years_used"] == 20
        # No sobrescrito → mantiene default
        assert fin["electricity_inflation_rate_used"] == 0.06

    def test_financial_rechaza_inputs_invalidos(self, client, fake_tmy):
        with patch("solarscan_mx.api.main.get_tmy", return_value=fake_tmy):
            r = client.post(
                "/estimate",
                json={
                    "lat": 19.62,
                    "lon": -99.32,
                    "capacity_kw": 5.0,
                    "annual_consumption_kwh": 7000.0,
                    "tariff_category": "1",
                    "financial": {"discount_rate": 1.5},  # >1, inválido
                },
            )
        assert r.status_code == 422
