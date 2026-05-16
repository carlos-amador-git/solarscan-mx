"""Configuración de rate limiting (slowapi).

## Diseño

- Backend: memoria (single-process MVP). En producción multi-worker
  habría que sustituir por Redis vía `Limiter(storage_uri="redis://...")`.
- Key: IP del cliente vía `get_remote_address`. No hay auth, así que la
  IP es el único discriminador. Si se monta detrás de proxy, ajustar
  trust de X-Forwarded-For en el deployment.
- Defaults conservadores que NO bloqueen un demo orgánico pero detengan
  scraping abusivo.
- Overrides vía env var: `SOLARSCAN_RATE_LIMIT_<ENDPOINT>` (formato slowapi).
- Kill switch: `SOLARSCAN_RATE_LIMIT_DISABLED=1` para tests/desarrollo.

## Limits por endpoint (defaults)

| Endpoint            | Default       | Razón                                        |
|---------------------|---------------|----------------------------------------------|
| Global              | 30/minute     | Catch-all para health, legal/aviso, lookups  |
| /estimate           | 20/minute     | PVGIS upstream + cache caliente; ~3s/llamada |
| /detect             | 15/minute     | Overpass tiene rate limits propios           |
| /lead               | 5/minute      | Anti-spam form opcional                      |
| /ingest/cfe-*       | 10/minute     | Parsing XML + manual, cero upstream          |
"""

from __future__ import annotations

import os

from slowapi import Limiter
from slowapi.util import get_remote_address

RATE_LIMIT_DISABLED = os.getenv("SOLARSCAN_RATE_LIMIT_DISABLED") == "1"

DEFAULT_RATE_LIMIT_GLOBAL = "30/minute"
DEFAULT_RATE_LIMIT_ESTIMATE = "20/minute"
DEFAULT_RATE_LIMIT_EXPERT_ESTIMATE = "10/minute"
DEFAULT_RATE_LIMIT_DETECT = "15/minute"
DEFAULT_RATE_LIMIT_LEAD = "5/minute"
DEFAULT_RATE_LIMIT_INGEST = "10/minute"


def _resolve(env_var: str, default: str) -> str:
    """Lee el env var. Si está vacío o no definido, devuelve `default`."""
    value = os.getenv(env_var, "").strip()
    return value if value else default


# Public limits (función para que tests puedan reset entre runs).
def estimate_limit() -> str:
    return _resolve("SOLARSCAN_RATE_LIMIT_ESTIMATE", DEFAULT_RATE_LIMIT_ESTIMATE)


def expert_estimate_limit() -> str:
    return _resolve(
        "SOLARSCAN_RATE_LIMIT_EXPERT_ESTIMATE",
        DEFAULT_RATE_LIMIT_EXPERT_ESTIMATE,
    )


def detect_limit() -> str:
    return _resolve("SOLARSCAN_RATE_LIMIT_DETECT", DEFAULT_RATE_LIMIT_DETECT)


def lead_limit() -> str:
    return _resolve("SOLARSCAN_RATE_LIMIT_LEAD", DEFAULT_RATE_LIMIT_LEAD)


def ingest_limit() -> str:
    return _resolve("SOLARSCAN_RATE_LIMIT_INGEST", DEFAULT_RATE_LIMIT_INGEST)


def global_limit() -> str:
    return _resolve("SOLARSCAN_RATE_LIMIT_DEFAULT", DEFAULT_RATE_LIMIT_GLOBAL)


def build_limiter() -> Limiter:
    """Construye el Limiter de slowapi.

    Si RATE_LIMIT_DISABLED=1, devuelve un Limiter con backend de memoria
    pero sin defaults aplicados — los decoradores @limiter.limit("x/y")
    siguen funcionando pero podemos saltarlos sin tocar cada endpoint
    poniendo el limit a un valor astronómico.
    """
    enabled = not RATE_LIMIT_DISABLED
    return Limiter(
        key_func=get_remote_address,
        default_limits=[global_limit()] if enabled else [],
        enabled=enabled,
        storage_uri="memory://",
    )
