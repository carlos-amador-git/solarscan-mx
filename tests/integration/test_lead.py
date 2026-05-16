"""Tests Sprint B3 — endpoint /lead LFPDPPP compliant.

Verifica:
- Consent obligatorio (sin él → 422)
- Al menos un canal de contacto (email o phone)
- Sin storage por default (storage='memory_only')
- lead_id es UUIDv4 válido
"""

from __future__ import annotations

import re
import uuid

import pytest
from fastapi.testclient import TestClient

from solarscan_mx.api.main import app

UUID4_RE = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$",
    re.IGNORECASE,
)


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def base_submission() -> dict:
    return {
        "name": "Demo User",
        "email": "demo@example.com",
        "state": "Estado de México",
        "municipality": "Nicolás Romero",
        "capacity_kw": 5.0,
        "annual_kwh": 7000.0,
        "consent_accepted": True,
        "privacy_notice_version": "2026-05-08",
    }


class TestLeadHappyPath:
    def test_lead_acepta_y_devuelve_ack(self, client, base_submission):
        r = client.post("/lead", json=base_submission)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "lead_id" in body
        assert UUID4_RE.match(body["lead_id"])
        assert body["storage"] == "memory_only"
        assert "NO fue almacenada" in body["next_steps"]

    def test_lead_acepta_solo_telefono(self, client, base_submission):
        del base_submission["email"]
        base_submission["phone"] = "5544332211"
        r = client.post("/lead", json=base_submission)
        assert r.status_code == 200

    def test_lead_lead_id_unico_por_submission(self, client, base_submission):
        r1 = client.post("/lead", json=base_submission).json()
        r2 = client.post("/lead", json=base_submission).json()
        assert r1["lead_id"] != r2["lead_id"]


class TestLFPDPPPCompliance:
    def test_lead_sin_consent_rechaza(self, client, base_submission):
        base_submission["consent_accepted"] = False
        r = client.post("/lead", json=base_submission)
        assert r.status_code == 422
        assert "consent" in r.text.lower() or "privacy" in r.text.lower() or "aviso" in r.text.lower()

    def test_lead_sin_contacto_rechaza(self, client, base_submission):
        """Sin email ni phone, no hay canal de contacto."""
        del base_submission["email"]
        r = client.post("/lead", json=base_submission)
        assert r.status_code == 422

    def test_lead_email_invalido_rechaza(self, client, base_submission):
        base_submission["email"] = "not-an-email"
        r = client.post("/lead", json=base_submission)
        assert r.status_code == 422

    def test_lead_no_persiste_no_hay_get_endpoint(self, client, base_submission):
        """No debe existir un GET /lead/{id} que permita recuperar datos."""
        r = client.post("/lead", json=base_submission).json()
        lead_id = r["lead_id"]
        # Cualquier intento de leer debe fallar con 405 o 404
        rget = client.get(f"/lead/{lead_id}")
        assert rget.status_code in (404, 405), (
            f"No debe existir endpoint para leer leads. Got {rget.status_code}"
        )


class TestSchemaValidation:
    def test_lead_privacy_notice_version_obligatoria(self, client, base_submission):
        del base_submission["privacy_notice_version"]
        r = client.post("/lead", json=base_submission)
        assert r.status_code == 422

    def test_lead_capacity_negativa_rechaza(self, client, base_submission):
        base_submission["capacity_kw"] = -5
        r = client.post("/lead", json=base_submission)
        assert r.status_code == 422


class TestLeadIdIsValidUUID4:
    def test_lead_id_es_uuid4_parseable(self, client, base_submission):
        r = client.post("/lead", json=base_submission).json()
        parsed = uuid.UUID(r["lead_id"])
        assert parsed.version == 4
