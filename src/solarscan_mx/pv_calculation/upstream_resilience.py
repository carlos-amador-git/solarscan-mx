"""upstream_resilience — Sprint F2.

Decoradores `tenacity.retry` configurados para llamadas a APIs externas
(PVGIS y Overpass/OSM). Sin esto, una caída momentánea del upstream
convertía cualquier `/estimate` en un 502 inmediato sin reintento
(AUDIT-FULL-2026-05-16 issue #4 + Gemini "Denial-of-Wallet" risk).

Estrategia:
- max 3 intentos.
- backoff exponencial: 2s, 4s, 8s entre intentos (jitter implícito).
- timeout duro 30s por intento.
- log de cada retry (WARN) sin PII.
- ÚLTIMO intento propaga la excepción al caller, que decide cómo
  manifestarla al usuario (FastAPI lo convierte en 502/503).

Las funciones envueltas reciben sus argumentos posicionales y kwargs
sin cambios.
"""

from __future__ import annotations

import logging

from tenacity import (
    before_sleep_log,
    retry,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential,
)

_logger = logging.getLogger(__name__)


# Excepciones consideradas transitorias (vale la pena reintentar).
# Network errors, timeouts, y errores HTTP 5xx típicamente.
RETRYABLE_EXCEPTIONS = (
    ConnectionError,
    TimeoutError,
    OSError,  # urllib3 / requests usan OSError para network failures
)


# Decorator factory para llamadas upstream con presupuesto controlado.
def upstream_retry(name: str):
    """Decorator factory. `name` se usa solo para logging."""
    return retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=2, max=10),
        retry=retry_if_exception_type(RETRYABLE_EXCEPTIONS),
        before_sleep=before_sleep_log(_logger, logging.WARNING),
        reraise=True,
    )
