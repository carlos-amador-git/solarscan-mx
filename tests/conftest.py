"""Test session setup global.

Desactiva rate limiting (slowapi) durante toda la suite. Las pruebas de
los rate limits viven en `tests/integration/test_rate_limit.py` y se
activan explícitamente con un `LIMITER_ENABLED` clone.
"""

from __future__ import annotations

import os

# DEBE ejecutarse ANTES de cualquier import de `solarscan_mx.api.main`.
# pytest carga este archivo al inicio del session, así que estamos a tiempo.
os.environ.setdefault("SOLARSCAN_RATE_LIMIT_DISABLED", "1")
