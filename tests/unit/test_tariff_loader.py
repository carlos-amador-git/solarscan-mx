"""Tests para tariff_loader: carga del JSON oficial CFE 2026 abril."""

from __future__ import annotations

from pathlib import Path

import pytest

from solarscan_mx.economics.cfe_tariffs import (
    TariffCategory,
    calculate_bill_mxn,
)
from solarscan_mx.economics.tariff_loader import (
    build_dac_price,
    build_schedule,
    current_season_for_month,
    load_dataset,
)

DATASET_PATH = Path(__file__).parents[2] / "data" / "cfe_tariffs_2026_abril.json"


@pytest.fixture(scope="module")
def dataset() -> dict:
    return load_dataset(DATASET_PATH)


class TestSeason:
    @pytest.mark.parametrize("month", [4, 5, 6, 7, 8, 9, 10])
    def test_summer_months(self, month):
        assert current_season_for_month(month) == "summer"

    @pytest.mark.parametrize("month", [1, 2, 3, 11, 12])
    def test_out_of_summer_months(self, month):
        assert current_season_for_month(month) == "out_of_summer"

    def test_invalid_month(self):
        with pytest.raises(ValueError):
            current_season_for_month(13)


class TestLoadDataset:
    def test_dataset_has_all_categories(self, dataset):
        expected = {"1", "1A", "1B", "1C", "1D", "1E", "1F", "DAC"}
        assert set(dataset["tariffs"].keys()) == expected

    def test_metadata(self, dataset):
        assert dataset["year"] == 2026
        assert dataset["month"] == "abril"
        assert dataset["currency"] == "MXN"
        assert dataset["iva_included"] is False


class TestBuildSchedule:
    def test_t1_anual(self, dataset):
        s = build_schedule(dataset, TariffCategory.T1)
        # Tarifa 1: 3 bloques publicados
        assert len(s.blocks) == 3
        assert s.blocks[0].upper_kwh == 75
        assert s.blocks[0].price_mxn_per_kwh == 1.119
        assert s.blocks[-1].upper_kwh is None

    def test_t1_no_acepta_season(self, dataset):
        # Tarifa 1 acepta el parámetro pero lo ignora
        s_noarg = build_schedule(dataset, TariffCategory.T1)
        s_summer = build_schedule(dataset, TariffCategory.T1, season="summer")
        assert s_noarg.blocks == s_summer.blocks

    def test_t1f_summer_subsidio(self, dataset):
        s = build_schedule(dataset, TariffCategory.T1F, season="summer")
        # 1F verano básico debe ser muy bajo (zona ≥33°C, máximo subsidio)
        assert s.blocks[0].price_mxn_per_kwh == 0.836
        assert s.blocks[0].upper_kwh == 300

    def test_t1f_out_of_summer_pierde_subsidio(self, dataset):
        s = build_schedule(dataset, TariffCategory.T1F, season="out_of_summer")
        # Fuera de verano usa la escala estándar 1.144
        assert s.blocks[0].price_mxn_per_kwh == 1.144

    def test_t1a_requires_season(self, dataset):
        with pytest.raises(ValueError, match="requiere season"):
            build_schedule(dataset, TariffCategory.T1A)

    def test_dac_rejects_build_schedule(self, dataset):
        with pytest.raises(ValueError, match="DAC requiere región"):
            build_schedule(dataset, TariffCategory.DAC)


class TestDACPrice:
    def test_baja_california_summer(self, dataset):
        p = build_dac_price(dataset, "Baja California", "summer")
        assert p.price_mxn_per_kwh == 6.392
        assert p.fixed_charge_mxn == 144.95
        assert p.is_seasonal is True

    def test_baja_california_out_of_summer(self, dataset):
        p = build_dac_price(dataset, "Baja California", "out_of_summer")
        assert p.price_mxn_per_kwh == 5.490

    def test_central_no_seasonal(self, dataset):
        # Región Central tiene single_price y NO depende de temporada
        p_summer = build_dac_price(dataset, "Central", "summer")
        p_winter = build_dac_price(dataset, "Central", "out_of_summer")
        assert p_summer.price_mxn_per_kwh == p_winter.price_mxn_per_kwh == 6.574
        assert p_summer.is_seasonal is False

    def test_unknown_region(self, dataset):
        with pytest.raises(KeyError, match="no encontrada"):
            build_dac_price(dataset, "Atlántida", "summer")


class TestEndToEndBilling:
    def test_t1_calcula_factura_oficial(self, dataset):
        # 200 kWh en Tarifa 1 (todo año):
        # 75*1.119 + 65*1.361 + 60*3.98 = 83.93 + 88.47 + 238.80 = 411.20
        # con IVA 16% = 477.00
        s = build_schedule(dataset, TariffCategory.T1)
        bill = calculate_bill_mxn(200, s)
        expected_subtotal = 75 * 1.119 + 65 * 1.361 + 60 * 3.98
        assert bill == pytest.approx(expected_subtotal * 1.16, rel=1e-4)

    def test_t1f_summer_consumo_alto(self, dataset):
        # 1F verano, 1000 kWh:
        # 300*0.836 + 700*1.036 = 250.80 + 725.20 = 976.00
        # IVA: 1132.16
        s = build_schedule(dataset, TariffCategory.T1F, season="summer")
        bill = calculate_bill_mxn(1000, s)
        expected_subtotal = 300 * 0.836 + 700 * 1.036
        assert bill == pytest.approx(expected_subtotal * 1.16, rel=1e-4)

    def test_dac_factura_calculada_manual(self, dataset):
        # DAC Central, 500 kWh:
        # cargo fijo 144.95 + 500 * 6.574 = 144.95 + 3287 = 3431.95
        # IVA: 3981.06
        p = build_dac_price(dataset, "Central", "summer")
        subtotal = p.fixed_charge_mxn + 500 * p.price_mxn_per_kwh
        assert subtotal == pytest.approx(144.95 + 500 * 6.574)
