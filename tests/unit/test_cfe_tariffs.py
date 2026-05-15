"""Tests para CFE tarifas y zonificación climática."""

from __future__ import annotations

import pytest

from solarscan_mx.economics.cfe_tariffs import (
    TariffBlock,
    TariffCategory,
    TariffSchedule,
    annual_savings_mxn,
    calculate_bill_mxn,
)
from solarscan_mx.economics.climate_zones import (
    MunicipalityKey,
    TariffZoneNotFound,
    applies_dac,
    lookup_tariff_category,
)

# Esquema de prueba — NO refleja tarifas oficiales reales.
# Solo valida la mecánica de cálculo escalonado.
TEST_SCHEDULE = TariffSchedule(
    category=TariffCategory.T1,
    blocks=(
        TariffBlock(upper_kwh=100, price_mxn_per_kwh=1.0),
        TariffBlock(upper_kwh=300, price_mxn_per_kwh=2.0),
        TariffBlock(upper_kwh=None, price_mxn_per_kwh=4.0),
    ),
    fixed_charge_mxn=0.0,
    iva_rate=0.16,
)


class TestTariffBlock:
    def test_negative_price_raises(self):
        with pytest.raises(ValueError, match="price_mxn_per_kwh"):
            TariffBlock(upper_kwh=100, price_mxn_per_kwh=-1)

    def test_zero_upper_raises(self):
        with pytest.raises(ValueError, match="upper_kwh"):
            TariffBlock(upper_kwh=0, price_mxn_per_kwh=1)


class TestTariffSchedule:
    def test_empty_blocks_raises(self):
        with pytest.raises(ValueError, match="blocks no puede estar vacío"):
            TariffSchedule(category=TariffCategory.T1, blocks=())

    def test_last_block_must_be_unbounded(self):
        with pytest.raises(ValueError, match="último bloque DEBE tener"):
            TariffSchedule(
                category=TariffCategory.T1,
                blocks=(TariffBlock(upper_kwh=100, price_mxn_per_kwh=1.0),),
            )

    def test_blocks_unordered_raises(self):
        with pytest.raises(ValueError, match="ordenados"):
            TariffSchedule(
                category=TariffCategory.T1,
                blocks=(
                    TariffBlock(upper_kwh=200, price_mxn_per_kwh=1.0),
                    TariffBlock(upper_kwh=100, price_mxn_per_kwh=2.0),
                    TariffBlock(upper_kwh=None, price_mxn_per_kwh=3.0),
                ),
            )


class TestCalculateBill:
    def test_zero_consumption(self):
        assert calculate_bill_mxn(0, TEST_SCHEDULE) == 0.0

    def test_consumption_in_first_block(self):
        # 50 kWh × $1 × 1.16 = 58
        assert calculate_bill_mxn(50, TEST_SCHEDULE) == pytest.approx(58.0)

    def test_consumption_spans_two_blocks(self):
        # 100×1 + 100×2 = 300; *1.16 = 348
        assert calculate_bill_mxn(200, TEST_SCHEDULE) == pytest.approx(348.0)

    def test_consumption_in_excess_block(self):
        # 100×1 + 200×2 + 100×4 = 100+400+400 = 900; *1.16 = 1044
        assert calculate_bill_mxn(400, TEST_SCHEDULE) == pytest.approx(1044.0)

    def test_negative_consumption_raises(self):
        with pytest.raises(ValueError):
            calculate_bill_mxn(-10, TEST_SCHEDULE)


class TestAnnualSavings:
    def test_pv_zero_no_savings(self):
        assert annual_savings_mxn(1000, 0, TEST_SCHEDULE) == 0.0

    def test_pv_covers_all(self):
        bill = calculate_bill_mxn(1000, TEST_SCHEDULE)
        savings = annual_savings_mxn(1000, 1000, TEST_SCHEDULE)
        assert savings == pytest.approx(bill)

    def test_pv_overshoots_capped_to_consumption(self):
        bill = calculate_bill_mxn(500, TEST_SCHEDULE)
        # PV genera más de lo que se consume → ahorro = factura completa
        savings = annual_savings_mxn(500, 5000, TEST_SCHEDULE)
        assert savings == pytest.approx(bill)


class TestClimateZones:
    def test_known_municipality(self):
        cat = lookup_tariff_category(MunicipalityKey("México", "Nicolás Romero"))
        assert cat == TariffCategory.T1

    def test_case_insensitive(self):
        cat = lookup_tariff_category(MunicipalityKey("YUCATÁN", "MÉRIDA"))
        assert cat == TariffCategory.T1C

    def test_unknown_municipality_raises(self):
        with pytest.raises(TariffZoneNotFound):
            lookup_tariff_category(MunicipalityKey("Marte", "Olympus Mons"))


class TestAppliesDac:
    def test_below_threshold_t1(self):
        assert not applies_dac(200, TariffCategory.T1)

    def test_above_threshold_t1(self):
        assert applies_dac(300, TariffCategory.T1)

    def test_t1c_higher_threshold(self):
        # 850 kWh: límite T1C
        assert not applies_dac(800, TariffCategory.T1C)
        assert applies_dac(900, TariffCategory.T1C)

    def test_dac_always_dac(self):
        assert applies_dac(0, TariffCategory.DAC)
