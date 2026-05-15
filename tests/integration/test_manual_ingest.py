"""Tests Sprint 3B.1 — P0.8 endpoint /ingest/cfe-manual.

Cubre:
- Happy path 1, 3 y 6 períodos
- Validación pydantic: kwh<0, periods<1 o >6, tariff inválida, year/month fuera de rango
- data_source='html' en cada período
- derive_annual_kwh() invocado y completa estimated_annual_kwh
- Cadena a /estimate con valores derivados
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from solarscan_mx.api.main import app

client = TestClient(app)


def _payload(tariff: str = "1", n: int = 3, kwh_each: float = 300.0) -> dict:
    periods = [
        {
            "period_label": f"P{i + 1}",
            "year": 2026,
            "month_end": ((i * 2) % 12) + 1,
            "kwh": kwh_each,
        }
        for i in range(n)
    ]
    return {"tariff_category": tariff, "periods": periods}


class TestHappyPath:
    def test_three_periods_returns_200_and_extracts_correctly(self) -> None:
        r = client.post("/ingest/cfe-manual", json=_payload(n=3, kwh_each=300))
        assert r.status_code == 200
        body = r.json()
        assert body["tariff_category"] == "1"
        assert body["tariff_category_confidence"] == "medium"
        assert len(body["consumption_history"]) == 3
        # 3 limpios → confidence="medium" en derive_annual_kwh
        assert body["estimated_annual_kwh_confidence"] == "medium"
        # 300 kWh × 6 bimestres = 1800
        assert body["estimated_annual_kwh"] == pytest.approx(1800.0)

    def test_six_periods_returns_high_confidence(self) -> None:
        r = client.post("/ingest/cfe-manual", json=_payload(n=6, kwh_each=250))
        assert r.status_code == 200
        body = r.json()
        # ≥4 limpios → high
        assert body["estimated_annual_kwh_confidence"] == "high"
        assert body["estimated_annual_kwh"] == pytest.approx(1500.0)

    def test_one_period_low_confidence(self) -> None:
        r = client.post("/ingest/cfe-manual", json=_payload(n=1, kwh_each=400))
        assert r.status_code == 200
        body = r.json()
        # 1 limpio → low
        assert body["estimated_annual_kwh_confidence"] == "low"
        assert body["estimated_annual_kwh"] == pytest.approx(2400.0)

    def test_every_period_marked_html(self) -> None:
        r = client.post("/ingest/cfe-manual", json=_payload(n=3))
        assert r.status_code == 200
        for p in r.json()["consumption_history"]:
            assert p["data_source"] == "html"

    def test_with_state_and_municipality(self) -> None:
        payload = _payload(n=2)
        payload["state"] = "Sonora"
        payload["municipality"] = "Hermosillo"
        r = client.post("/ingest/cfe-manual", json=payload)
        assert r.status_code == 200
        body = r.json()
        assert body["state"] == "Sonora"
        assert body["municipality"] == "Hermosillo"

    def test_dac_accepted(self) -> None:
        r = client.post("/ingest/cfe-manual", json=_payload(tariff="DAC", n=3))
        assert r.status_code == 200
        assert r.json()["tariff_category"] == "DAC"


class TestValidacionPydantic:
    def test_kwh_negative_rejected(self) -> None:
        payload = _payload(n=1)
        payload["periods"][0]["kwh"] = -5.0
        r = client.post("/ingest/cfe-manual", json=payload)
        assert r.status_code == 422

    def test_zero_periods_rejected(self) -> None:
        r = client.post("/ingest/cfe-manual", json={"tariff_category": "1", "periods": []})
        assert r.status_code == 422

    def test_seven_periods_rejected(self) -> None:
        r = client.post("/ingest/cfe-manual", json=_payload(n=7))
        assert r.status_code == 422

    def test_invalid_tariff_rejected(self) -> None:
        r = client.post("/ingest/cfe-manual", json=_payload(tariff="2", n=1))
        assert r.status_code == 422

    def test_missing_tariff_rejected(self) -> None:
        r = client.post("/ingest/cfe-manual", json={"periods": _payload(n=1)["periods"]})
        assert r.status_code == 422

    def test_year_out_of_range_rejected(self) -> None:
        payload = _payload(n=1)
        payload["periods"][0]["year"] = 1990
        r = client.post("/ingest/cfe-manual", json=payload)
        assert r.status_code == 422

    def test_month_out_of_range_rejected(self) -> None:
        payload = _payload(n=1)
        payload["periods"][0]["month_end"] = 13
        r = client.post("/ingest/cfe-manual", json=payload)
        assert r.status_code == 422

    def test_empty_period_label_rejected(self) -> None:
        payload = _payload(n=1)
        payload["periods"][0]["period_label"] = ""
        r = client.post("/ingest/cfe-manual", json=payload)
        assert r.status_code == 422


class TestCadenaAEstimate:
    """El output de /ingest/cfe-manual alimenta correctamente a /estimate."""

    def test_manual_then_estimate_dummy_smoke(self, monkeypatch) -> None:
        """No tocamos PVGIS real; verificamos que el response es válido para /estimate."""
        r = client.post("/ingest/cfe-manual", json=_payload(tariff="1C", n=3, kwh_each=500))
        assert r.status_code == 200
        body = r.json()
        # Los campos que /estimate necesita están presentes y tipados:
        assert isinstance(body["estimated_annual_kwh"], float)
        assert body["tariff_category"] in {"1", "1A", "1B", "1C", "1D", "1E", "1F", "DAC"}
        # Estimated × 6 = consumo anual usable
        assert body["estimated_annual_kwh"] > 0
