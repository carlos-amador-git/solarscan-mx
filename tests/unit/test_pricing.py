"""Tests Sprint A1 — benchmarks públicos de costo PV residencial MX."""

from __future__ import annotations

import math

import pytest

from solarscan_mx.economics.pricing import (
    BENCHMARK_MXN_PER_KWP_HIGH,
    BENCHMARK_MXN_PER_KWP_LOW,
    DEFAULT_PANEL_WATTS,
    InvestmentRange,
    estimate_investment,
    estimate_payback,
    recommend_system,
)


class TestEstimateInvestment:
    def test_rango_5kwp_es_proporcional(self) -> None:
        r = estimate_investment(5.0)
        assert r.low_mxn == 5.0 * BENCHMARK_MXN_PER_KWP_LOW
        assert r.high_mxn == 5.0 * BENCHMARK_MXN_PER_KWP_HIGH
        assert r.low_mxn < r.mid_mxn < r.high_mxn

    def test_rango_3kwp_pequeno(self) -> None:
        r = estimate_investment(3.0)
        # 3 * 17000 = 51000, 3 * 28000 = 84000
        assert r.low_mxn == pytest.approx(51_000.0)
        assert r.high_mxn == pytest.approx(84_000.0)

    def test_source_cita_anes_y_publicos(self) -> None:
        r = estimate_investment(5.0)
        # Source debe mencionar al menos ANES Y algún benchmark público actualizado
        assert "ANES" in r.source
        assert "MX 2025" in r.source

    def test_capacity_negativa_o_cero_falla(self) -> None:
        with pytest.raises(ValueError, match="capacity_kw debe ser >0"):
            estimate_investment(0)
        with pytest.raises(ValueError, match="capacity_kw debe ser >0"):
            estimate_investment(-1.5)

    def test_rango_per_kwp_se_expone(self) -> None:
        r = estimate_investment(5.0)
        assert r.range_per_kwp_mxn_low == 17_000.0
        assert r.range_per_kwp_mxn_high == 28_000.0


class TestRecommendSystem:
    def test_5kwp_default_550w_da_10_paneles(self) -> None:
        # 5000 / 550 = 9.09 → ceil = 10
        r = recommend_system(5.0)
        assert r.panels_recommended == 10
        assert r.panel_watts_assumed == DEFAULT_PANEL_WATTS

    def test_3_3kwp_550w_da_6_paneles(self) -> None:
        # 3300 / 550 = 6.0 → ceil = 6
        r = recommend_system(3.3, panel_watts=550)
        assert r.panels_recommended == 6

    def test_3_4kwp_550w_da_7_paneles(self) -> None:
        # 3400 / 550 = 6.18 → ceil = 7
        r = recommend_system(3.4, panel_watts=550)
        assert r.panels_recommended == 7

    def test_custom_panel_watts_se_respeta(self) -> None:
        # 5 kWp con paneles de 500W = 10 paneles exactos
        r = recommend_system(5.0, panel_watts=500)
        assert r.panels_recommended == 10
        assert r.panel_watts_assumed == 500

    def test_capacity_cero_o_negativa_falla(self) -> None:
        with pytest.raises(ValueError):
            recommend_system(0)
        with pytest.raises(ValueError):
            recommend_system(-1)

    def test_panel_watts_invalido_falla(self) -> None:
        with pytest.raises(ValueError):
            recommend_system(5.0, panel_watts=0)
        with pytest.raises(ValueError):
            recommend_system(5.0, panel_watts=-100)

    def test_source_cita_marcas_publicas(self) -> None:
        r = recommend_system(5.0)
        # No inventamos marcas — solo Tier-1 reconocidas
        assert "Tier-1" in r.source
        assert "Wp" in r.source


class TestEstimatePayback:
    def test_payback_low_y_high_estan_ordenados(self) -> None:
        inv = estimate_investment(5.0)
        p = estimate_payback(15_000.0, inv)
        assert p.payback_years_low < p.payback_years_high

    def test_payback_matematicamente_correcto(self) -> None:
        # Inversión: low=85,000 high=140,000 (5 kWp)
        # Ahorro anual: 17,000 MXN
        # Payback low = 85,000 / 17,000 = 5.0
        # Payback high = 140,000 / 17,000 = 8.235... ~8.2
        inv = estimate_investment(5.0)
        p = estimate_payback(17_000.0, inv)
        assert p.payback_years_low == pytest.approx(5.0, abs=0.1)
        assert p.payback_years_high == pytest.approx(8.2, abs=0.1)

    def test_payback_sin_ahorro_falla(self) -> None:
        inv = estimate_investment(5.0)
        with pytest.raises(ValueError, match="annual_savings_mxn debe ser >0"):
            estimate_payback(0, inv)
        with pytest.raises(ValueError):
            estimate_payback(-100, inv)

    def test_note_aclara_que_es_simple(self) -> None:
        inv = estimate_investment(5.0)
        p = estimate_payback(15_000.0, inv)
        # El note debe aclarar que es payback simple, no NPV/IRR
        assert "simple" in p.note.lower()
        assert "npv" in p.note.lower() or "irr" in p.note.lower()


class TestRangoBenchmarkSeMantiene:
    """Si los benchmarks cambian, hay que actualizar también el módulo docstring
    y las citas en el source string. Este test bloquea cambios silenciosos.
    """

    def test_low_es_17000_mxn_por_kwp(self) -> None:
        assert BENCHMARK_MXN_PER_KWP_LOW == 17_000.0

    def test_high_es_28000_mxn_por_kwp(self) -> None:
        assert BENCHMARK_MXN_PER_KWP_HIGH == 28_000.0

    def test_default_panel_es_550w(self) -> None:
        # Tier-1 mono 2025 estándar — si cambia, actualizar PANEL_SOURCE también
        assert DEFAULT_PANEL_WATTS == 550


def test_dataclasses_son_frozen() -> None:
    """Los benchmarks no deben mutarse en tiempo de ejecución."""
    from dataclasses import FrozenInstanceError

    inv = InvestmentRange(0, 0, 0, 0, 0, "")
    with pytest.raises(FrozenInstanceError):
        inv.low_mxn = 99  # type: ignore[misc]


def test_integracion_recommend_y_invest_consistentes() -> None:
    """5 kWp debe dar 10 paneles y rango 85k-140k MXN."""
    cap = 5.0
    sys = recommend_system(cap)
    inv = estimate_investment(cap)
    # 10 paneles * 550W = 5,500W ≥ 5,000W solicitados
    assert sys.panels_recommended * sys.panel_watts_assumed >= cap * 1000
    # Rango aproximado al producto manual
    assert math.isclose(inv.low_mxn, 5.0 * 17_000)
    assert math.isclose(inv.high_mxn, 5.0 * 28_000)
