"""Tests para uncertainty_bands — P50/P90 por RSS."""

import math

import pytest

from solarscan_mx.pv_calculation.uncertainty_bands import (
    Z_SCORE_P90,
    UncertaintyResult,
    compute_uncertainty_bands,
)


class TestComputeUncertaintyBands:
    def test_defaults_iea_pvps_t13_18(self):
        """Con defaults (4/3/2/1), σ_total = √(16+9+4+1) = √30 ≈ 5.48%."""
        result = compute_uncertainty_bands(p50_kwh=10000)
        expected_sigma = math.sqrt(4**2 + 3**2 + 2**2 + 1**2)
        assert result.sigma_total_percent == pytest.approx(expected_sigma, rel=1e-6)
        # P90 = P50 × (1 - 1.282 × 5.48/100) ≈ P50 × 0.9298
        expected_p90 = 10000 * (1 - Z_SCORE_P90 * expected_sigma / 100)
        assert result.p90_kwh == pytest.approx(expected_p90)

    def test_p90_menor_que_p50(self):
        result = compute_uncertainty_bands(p50_kwh=8000)
        assert result.p90_kwh < result.p50_kwh
        assert result.p95_kwh < result.p90_kwh  # P95 más conservador

    def test_sigma_cero_significa_sin_incertidumbre(self):
        """Si todas las σ son 0, P90 = P95 = P50."""
        result = compute_uncertainty_bands(
            p50_kwh=5000,
            sigma_resource_percent=0,
            sigma_transposition_percent=0,
            sigma_soiling_percent=0,
            sigma_degradation_percent=0,
            sigma_other_percent=0,
        )
        assert result.sigma_total_percent == 0
        assert result.p90_kwh == pytest.approx(5000)
        assert result.p95_kwh == pytest.approx(5000)

    def test_breakdown_contiene_categorias(self):
        result = compute_uncertainty_bands(p50_kwh=7000)
        expected_keys = {"resource", "transposition", "soiling", "degradation", "other"}
        assert set(result.breakdown.keys()) == expected_keys

    def test_p50_negativo_raises(self):
        with pytest.raises(ValueError, match="p50_kwh"):
            compute_uncertainty_bands(p50_kwh=-1)

    def test_sigma_negativa_raises(self):
        with pytest.raises(ValueError, match="sigma_resource"):
            compute_uncertainty_bands(
                p50_kwh=5000, sigma_resource_percent=-1
            )

    def test_method_citation_referencia_iea(self):
        result = compute_uncertainty_bands(p50_kwh=5000)
        assert "IEA PVPS" in result.method
        assert "Task 13" in result.citation

    def test_rss_combination_correcta(self):
        """Sanity: σ_total² = Σ σ_i² (cuadrática, no suma simple)."""
        result = compute_uncertainty_bands(
            p50_kwh=10000,
            sigma_resource_percent=5,
            sigma_transposition_percent=0,
            sigma_soiling_percent=0,
            sigma_degradation_percent=0,
        )
        # Si solo σ_recurso=5%, σ_total debería ser 5%, no menos
        assert result.sigma_total_percent == pytest.approx(5.0)


class TestUncertaintyResultDataclass:
    def test_invariante_p90_le_p50(self):
        """El dataclass debe rechazar si p90 > p50 (estado inválido)."""
        with pytest.raises(ValueError, match="p90_kwh"):
            UncertaintyResult(
                p50_kwh=5000,
                p90_kwh=6000,  # inválido
                p95_kwh=4000,
                sigma_total_percent=10,
                breakdown={},
                method="test",
                citation="test",
            )
