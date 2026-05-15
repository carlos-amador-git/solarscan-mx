"""Tests para billing.py: factura anual y ahorro con PV."""

from __future__ import annotations

import pytest

from solarscan_mx.economics.billing import (
    annual_bill_mxn,
    annual_savings_with_pv_mxn,
    get_default_dataset,
)
from solarscan_mx.economics.cfe_tariffs import TariffCategory


@pytest.fixture(scope="module")
def dataset() -> dict:
    return get_default_dataset()


class TestAnnualBill:
    def test_t1_anual_uniform(self, dataset):
        # T1 4500 kWh/año = 375 kWh/mes promedio. Sin verano/no-verano.
        bill = annual_bill_mxn(4500, dataset, TariffCategory.T1)
        assert bill > 0

    def test_t1c_uses_seasonal_proration(self, dataset):
        # T1C verano tiene básico subsidiado a 1.001; no-verano a 1.144.
        # Mismo consumo total → factura T1C ≠ T1 (porque T1C tiene más subsidio en verano).
        bill_t1c = annual_bill_mxn(6000, dataset, TariffCategory.T1C)
        bill_t1 = annual_bill_mxn(6000, dataset, TariffCategory.T1)
        # T1C es más subsidiada que T1 (zona cálida)
        assert bill_t1c < bill_t1

    def test_t1f_summer_subsidy_significant(self, dataset):
        # T1F (zona ≥33°C) tiene el mayor subsidio de verano: básico a 0.836
        bill = annual_bill_mxn(8000, dataset, TariffCategory.T1F)
        # Con tanto subsidio, una casa con 8000 kWh/año en T1F paga menos que T1
        bill_t1 = annual_bill_mxn(8000, dataset, TariffCategory.T1)
        assert bill < bill_t1

    def test_dac_requires_region(self, dataset):
        with pytest.raises(ValueError, match="DAC requiere dac_region"):
            annual_bill_mxn(8000, dataset, TariffCategory.DAC)

    def test_dac_central_no_seasonal(self, dataset):
        # DAC Central: $6.574/kWh todo el año + $144.95/mes fijo
        bill = annual_bill_mxn(6000, dataset, TariffCategory.DAC, dac_region="Central")
        # Aproximación: (144.95*12 + 6000*6.574) * 1.16
        expected = (144.95 * 12 + 6000 * 6.574) * 1.16
        assert bill == pytest.approx(expected, rel=0.01)

    def test_dac_baja_california_seasonal(self, dataset):
        # BC tiene precios distintos verano vs no-verano (6.392 vs 5.490)
        bill = annual_bill_mxn(6000, dataset, TariffCategory.DAC, dac_region="Baja California")
        # Verano: 6000*7/12*6.392 = 22372 ; No-verano: 6000*5/12*5.490 = 13725
        # Fijo: 144.95*12 = 1739.4 → total 37836.4 + IVA = 43890
        summer_kwh = 6000 * 7 / 12
        winter_kwh = 6000 * 5 / 12
        expected = (
            summer_kwh * 6.392 + winter_kwh * 5.490 + 144.95 * 12
        ) * 1.16
        assert bill == pytest.approx(expected, rel=0.01)

    def test_negative_consumption_raises(self, dataset):
        with pytest.raises(ValueError):
            annual_bill_mxn(-100, dataset, TariffCategory.T1)


class TestAnnualSavings:
    def test_pv_covers_all_t1(self, dataset):
        # PV genera más que el consumo → factura con PV = 0, ahorro = factura sin
        savings, without, with_pv = annual_savings_with_pv_mxn(
            annual_consumption_kwh=4000,
            annual_pv_kwh=8000,
            dataset=dataset,
            category=TariffCategory.T1,
        )
        assert with_pv == 0.0
        assert savings == pytest.approx(without)

    def test_pv_partial_coverage_t1c(self, dataset):
        # 6000 kWh consumo, 4000 kWh PV → neto 2000 kWh
        savings, without, with_pv = annual_savings_with_pv_mxn(
            annual_consumption_kwh=6000,
            annual_pv_kwh=4000,
            dataset=dataset,
            category=TariffCategory.T1C,
        )
        assert without > with_pv > 0
        assert savings == pytest.approx(without - with_pv)

    def test_dac_pv_covers_consumption_but_fixed_charge_persists(self, dataset):
        # PV cubre todo el consumo, pero cargo fijo DAC sigue cobrándose
        savings, without, with_pv = annual_savings_with_pv_mxn(
            annual_consumption_kwh=10000,
            annual_pv_kwh=15000,
            dataset=dataset,
            category=TariffCategory.DAC,
            dac_region="Central",
        )
        # Factura "con PV" = solo cargo fijo + IVA
        expected_residual = 144.95 * 12 * 1.16  # ≈ 2017.78
        assert with_pv == pytest.approx(expected_residual, rel=0.01)
        assert savings < without
