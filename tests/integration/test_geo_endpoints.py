"""Tests integración para endpoints /v1/geo/* — Sprint G2."""

from __future__ import annotations

from fastapi.testclient import TestClient

from solarscan_mx.api.main import app

client = TestClient(app)


class TestGeoStates:
    def test_list_states_returns_32(self):
        r = client.get("/v1/geo/states")
        assert r.status_code == 200
        states = r.json()["states"]
        assert len(states) == 32
        assert all("inegi_key" in s and "name" in s for s in states)


class TestGeoMunicipalities:
    def test_cdmx_municipalities(self):
        r = client.get("/v1/geo/municipalities", params={"state": "09"})
        assert r.status_code == 200
        munis = r.json()["municipalities"]
        names = [m["name"] for m in munis]
        assert "Iztapalapa" in names

    def test_invalid_state_404(self):
        r = client.get("/v1/geo/municipalities", params={"state": "99"})
        assert r.status_code == 404


class TestGeoSearch:
    def test_search_iztapalapa(self):
        r = client.get("/v1/geo/search", params={"q": "iztapa"})
        assert r.status_code == 200
        results = r.json()["results"]
        assert any(x["mun_name"] == "Iztapalapa" for x in results)
        izt = next(x for x in results if x["mun_name"] == "Iztapalapa")
        assert izt["state_name"] == "Ciudad de México"
        assert 19.3 < izt["lat"] < 19.4

    def test_search_limit_capped_at_25(self):
        """limit=999 se capa a 25."""
        r = client.get("/v1/geo/search", params={"q": "a", "limit": 999})
        assert r.status_code == 200
        assert len(r.json()["results"]) <= 25

    def test_search_empty_q_returns_empty(self):
        r = client.get("/v1/geo/search", params={"q": "x"})
        assert r.status_code == 200
        assert r.json()["results"] == []
