"""Tests para upstream_resilience — decorator tenacity.retry."""

import pytest

from solarscan_mx.pv_calculation.upstream_resilience import (
    RETRYABLE_EXCEPTIONS,
    upstream_retry,
)


class TestUpstreamRetry:
    def test_no_retry_when_success(self):
        """Función que devuelve OK → 1 sola invocación."""
        counter = {"n": 0}

        @upstream_retry("test")
        def f():
            counter["n"] += 1
            return "ok"

        assert f() == "ok"
        assert counter["n"] == 1

    def test_retry_on_connection_error_then_success(self):
        """ConnectionError → retry. Después de 1 fallo y éxito → 2 calls."""
        counter = {"n": 0}

        @upstream_retry("test")
        def f():
            counter["n"] += 1
            if counter["n"] < 2:
                raise ConnectionError("transient")
            return "ok"

        assert f() == "ok"
        assert counter["n"] == 2

    def test_retry_max_3_then_reraise(self):
        """ConnectionError persistente → 3 attempts, después re-raises."""
        counter = {"n": 0}

        @upstream_retry("test")
        def f():
            counter["n"] += 1
            raise ConnectionError("always fails")

        with pytest.raises(ConnectionError, match="always fails"):
            f()
        assert counter["n"] == 3  # stop_after_attempt(3)

    def test_non_retryable_exception_immediate_raise(self):
        """ValueError no es transitorio → no retry, raise inmediato."""
        counter = {"n": 0}

        @upstream_retry("test")
        def f():
            counter["n"] += 1
            raise ValueError("bad input")

        with pytest.raises(ValueError, match="bad input"):
            f()
        assert counter["n"] == 1  # cero retries

    def test_retryable_exceptions_includes_network_types(self):
        """ConnectionError, TimeoutError, OSError son retryable."""
        assert ConnectionError in RETRYABLE_EXCEPTIONS
        assert TimeoutError in RETRYABLE_EXCEPTIONS
        assert OSError in RETRYABLE_EXCEPTIONS

    def test_arguments_preserved(self):
        """Decorator no debe alterar args/kwargs."""

        @upstream_retry("test")
        def add(a, b, *, c=0):
            return a + b + c

        assert add(2, 3, c=5) == 10
