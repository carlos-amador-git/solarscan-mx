"""Tests Sprint B2 — NPV/IRR financial.py."""

from __future__ import annotations

import pytest

from solarscan_mx.economics.financial import (
    DEFAULT_DISCOUNT_RATE,
    DEFAULT_ELECTRICITY_INFLATION,
    DEFAULT_PANEL_DEGRADATION,
    DEFAULT_SYSTEM_LIFETIME_YEARS,
    FinancialInputs,
    compute_financials,
)


class TestFinancialInputsValidation:
    def test_defaults_son_validos(self) -> None:
        FinancialInputs().validate()  # No raises

    def test_discount_rate_fuera_de_rango_falla(self) -> None:
        with pytest.raises(ValueError, match="discount_rate"):
            FinancialInputs(discount_rate=1.5).validate()
        with pytest.raises(ValueError, match="discount_rate"):
            FinancialInputs(discount_rate=0).validate()
        with pytest.raises(ValueError, match="discount_rate"):
            FinancialInputs(discount_rate=-0.1).validate()

    def test_inflation_fuera_de_rango_falla(self) -> None:
        with pytest.raises(ValueError, match="electricity_inflation_rate"):
            FinancialInputs(electricity_inflation_rate=-0.1).validate()
        with pytest.raises(ValueError, match="electricity_inflation_rate"):
            FinancialInputs(electricity_inflation_rate=1.5).validate()

    def test_lifetime_fuera_de_rango_falla(self) -> None:
        with pytest.raises(ValueError, match="system_lifetime_years"):
            FinancialInputs(system_lifetime_years=0).validate()
        with pytest.raises(ValueError, match="system_lifetime_years"):
            FinancialInputs(system_lifetime_years=50).validate()

    def test_degradation_fuera_de_rango_falla(self) -> None:
        with pytest.raises(ValueError, match="annual_degradation"):
            FinancialInputs(annual_degradation=-0.1).validate()
        with pytest.raises(ValueError, match="annual_degradation"):
            FinancialInputs(annual_degradation=0.2).validate()


class TestComputeFinancials:
    def test_proyecto_rentable_npv_positivo(self) -> None:
        """5kWp con ahorro $15k/año debe ser claramente NPV positivo."""
        r = compute_financials(investment_mxn=112_500, annual_savings_mxn=15_000)
        assert r.npv_mxn > 0
        assert r.irr_percent is not None
        assert r.breakeven_year is not None
        assert r.breakeven_year < DEFAULT_SYSTEM_LIFETIME_YEARS

    def test_proyecto_no_rentable_npv_negativo(self) -> None:
        """Inversión exorbitante vs ahorro mínimo → NPV negativo."""
        r = compute_financials(
            investment_mxn=10_000_000,  # 10 MM MXN
            annual_savings_mxn=5_000,  # solo 5k/año
        )
        assert r.npv_mxn < 0
        # IRR puede ser None o muy negativa
        if r.irr_percent is not None:
            assert r.irr_percent < DEFAULT_DISCOUNT_RATE * 100

    def test_irr_mayor_a_discount_implica_npv_positivo(self) -> None:
        """Si IRR > tasa de descuento, NPV debe ser positivo."""
        r = compute_financials(investment_mxn=85_000, annual_savings_mxn=15_000)
        if r.irr_percent is not None and r.irr_percent > DEFAULT_DISCOUNT_RATE * 100:
            assert r.npv_mxn > 0

    def test_inflation_alta_aumenta_npv(self) -> None:
        """Si CFE infla más, el ahorro vale más en términos nominales."""
        r_baja = compute_financials(
            112_500, 15_000, FinancialInputs(electricity_inflation_rate=0.02)
        )
        r_alta = compute_financials(
            112_500, 15_000, FinancialInputs(electricity_inflation_rate=0.10)
        )
        assert r_alta.npv_mxn > r_baja.npv_mxn

    def test_degradacion_alta_disminuye_npv(self) -> None:
        """Paneles que degradan más rápido producen menos NPV."""
        r_baja = compute_financials(
            112_500, 15_000, FinancialInputs(annual_degradation=0.001)
        )
        r_alta = compute_financials(
            112_500, 15_000, FinancialInputs(annual_degradation=0.02)
        )
        assert r_baja.npv_mxn > r_alta.npv_mxn

    def test_breakeven_year_es_int(self) -> None:
        r = compute_financials(85_000, 15_000)
        assert r.breakeven_year is not None
        assert isinstance(r.breakeven_year, int)
        assert 0 < r.breakeven_year < DEFAULT_SYSTEM_LIFETIME_YEARS

    def test_breakeven_none_si_nunca_recupera(self) -> None:
        """Proyecto donde nunca se recupera la inversión."""
        r = compute_financials(
            investment_mxn=10_000_000,
            annual_savings_mxn=100,
            inputs=FinancialInputs(system_lifetime_years=10),
        )
        assert r.breakeven_year is None

    def test_inversion_invalida_falla(self) -> None:
        with pytest.raises(ValueError, match="investment_mxn"):
            compute_financials(0, 15_000)
        with pytest.raises(ValueError, match="investment_mxn"):
            compute_financials(-100, 15_000)

    def test_savings_invalido_falla(self) -> None:
        with pytest.raises(ValueError, match="annual_savings_mxn"):
            compute_financials(85_000, 0)
        with pytest.raises(ValueError, match="annual_savings_mxn"):
            compute_financials(85_000, -1)


class TestSourceCitation:
    def test_source_cita_banxico_y_nrel(self) -> None:
        """Sin fuentes, el módulo es inventado. Forzamos que la cita sea visible."""
        r = compute_financials(85_000, 15_000)
        assert "Banxico" in r.source
        assert "NREL" in r.source
        assert "DOF" in r.source


class TestDefaults:
    def test_default_discount_es_10_porciento(self) -> None:
        assert DEFAULT_DISCOUNT_RATE == 0.10

    def test_default_inflation_es_6_porciento(self) -> None:
        assert DEFAULT_ELECTRICITY_INFLATION == 0.06

    def test_default_lifetime_25_anos(self) -> None:
        assert DEFAULT_SYSTEM_LIFETIME_YEARS == 25

    def test_default_degradation_0_5_porciento(self) -> None:
        assert DEFAULT_PANEL_DEGRADATION == 0.005
