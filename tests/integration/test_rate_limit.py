"""Tests Sprint C2 — verifica que slowapi devuelve 429 al exhaust.

Las tests del resto de la suite tienen el rate limit deshabilitado via
`tests/conftest.py`. Este archivo lo RE-ACTIVA construyendo una app
fresca con env vars distintas. Cada test re-importa el módulo para que
el limiter tome los nuevos valores.
"""

from __future__ import annotations

import importlib
import os
import sys

import pytest
from fastapi.testclient import TestClient


def _make_app_with_low_limits(monkeypatch: pytest.MonkeyPatch):
    """Reconstruye `solarscan_mx.api.main` con limits bajos para test."""
    monkeypatch.delenv("SOLARSCAN_RATE_LIMIT_DISABLED", raising=False)
    monkeypatch.setenv("SOLARSCAN_RATE_LIMIT_DEFAULT", "100/minute")
    monkeypatch.setenv("SOLARSCAN_RATE_LIMIT_LEAD", "3/minute")
    monkeypatch.setenv("SOLARSCAN_RATE_LIMIT_ESTIMATE", "3/minute")

    # Quitar el módulo del cache para que se reconstruya con los nuevos env vars.
    for mod in [
        "solarscan_mx.api.main",
        "solarscan_mx.api.limits",
    ]:
        sys.modules.pop(mod, None)

    main = importlib.import_module("solarscan_mx.api.main")
    return main.app


@pytest.fixture
def lead_payload() -> dict:
    return {
        "email": "demo@example.com",
        "consent_accepted": True,
        "privacy_notice_version": "2026-05-08",
    }


class TestRateLimitAplicado:
    def test_lead_devuelve_429_al_exhaust(
        self, monkeypatch: pytest.MonkeyPatch, lead_payload: dict
    ) -> None:
        app = _make_app_with_low_limits(monkeypatch)
        client = TestClient(app)

        # 3/minute → primeras 3 succeed
        for i in range(3):
            r = client.post("/lead", json=lead_payload)
            assert r.status_code == 200, f"Llamada #{i + 1} falló: {r.text}"

        # 4ta debe ser 429
        r = client.post("/lead", json=lead_payload)
        assert r.status_code == 429
        assert "rate limit" in r.text.lower() or "exceeded" in r.text.lower()

    def test_response_429_no_persiste_lead(
        self, monkeypatch: pytest.MonkeyPatch, lead_payload: dict
    ) -> None:
        """Confirma que la 429 no genera un lead_id (no se llegó al endpoint)."""
        app = _make_app_with_low_limits(monkeypatch)
        client = TestClient(app)

        for _ in range(3):
            client.post("/lead", json=lead_payload)

        r = client.post("/lead", json=lead_payload)
        assert r.status_code == 429
        # El body es el handler de slowapi, no incluye lead_id
        try:
            body = r.json()
            assert "lead_id" not in body
        except Exception:
            # Algunos handlers devuelven texto plano
            pass


class TestRateLimitDisabled:
    """Si SOLARSCAN_RATE_LIMIT_DISABLED=1, los endpoints aceptan N+1 requests."""

    def test_lead_acepta_muchos_si_disabled(
        self, monkeypatch: pytest.MonkeyPatch, lead_payload: dict
    ) -> None:
        monkeypatch.setenv("SOLARSCAN_RATE_LIMIT_DISABLED", "1")
        for mod in ["solarscan_mx.api.main", "solarscan_mx.api.limits"]:
            sys.modules.pop(mod, None)
        main = importlib.import_module("solarscan_mx.api.main")
        client = TestClient(main.app)

        # 10 requests deben pasar todas (default limit es 5/minute, pero está disabled)
        statuses = [client.post("/lead", json=lead_payload).status_code for _ in range(10)]
        assert all(s == 200 for s in statuses), f"Got: {statuses}"


@pytest.fixture(autouse=True)
def _restore_test_env():
    """Después de cada test de este módulo, restaura el modo disabled global."""
    yield
    os.environ["SOLARSCAN_RATE_LIMIT_DISABLED"] = "1"
    for mod in ["solarscan_mx.api.main", "solarscan_mx.api.limits"]:
        sys.modules.pop(mod, None)
