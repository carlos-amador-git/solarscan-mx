"""Tests Sprint D1 — derive_observed_mxn_per_kwh().

Verifica la derivación de tarifa MXN/kWh observada desde el recibo
CFE (BLOCKER 5 Camino D — usar la factura del usuario en vez del
dataset estático).
"""

from __future__ import annotations

import pytest

from solarscan_mx.ingestion.schemas import (
    CFEReceiptExtraction,
    ConsumptionPeriod,
)


def _period(
    *,
    kwh: float | None = 200.0,
    amount_mxn: float | None = 200.0,
    days: int | None = 60,
    estimated: bool | None = False,
    label: str = "P",
    year: int = 2026,
    month_end: int = 3,
) -> ConsumptionPeriod:
    return ConsumptionPeriod(
        period_label=label,
        year=year,
        month_end=month_end,
        kwh=kwh,
        amount_mxn=amount_mxn,
        days_in_period=days,
        is_estimated=estimated,
    )


def _extraction(periods: list[ConsumptionPeriod]) -> CFEReceiptExtraction:
    return CFEReceiptExtraction(consumption_history=periods)


class TestObservedRateConfidenceLevels:
    def test_cuatro_bimestres_limpios_dan_high(self) -> None:
        # 200 MXN / 200 kWh = 1.0 MXN/kWh constante
        ext = _extraction([_period(kwh=200, amount_mxn=200) for _ in range(4)])
        rate, conf = ext.derive_observed_mxn_per_kwh()
        assert rate == pytest.approx(1.0)
        assert conf == "high"

    def test_tres_bimestres_limpios_dan_medium(self) -> None:
        ext = _extraction([_period(kwh=200, amount_mxn=240) for _ in range(3)])
        rate, conf = ext.derive_observed_mxn_per_kwh()
        assert rate == pytest.approx(1.2)
        assert conf == "medium"

    def test_dos_bimestres_dan_low(self) -> None:
        ext = _extraction([_period(kwh=100, amount_mxn=150) for _ in range(2)])
        rate, conf = ext.derive_observed_mxn_per_kwh()
        assert rate == pytest.approx(1.5)
        assert conf == "low"

    def test_un_bimestre_da_low(self) -> None:
        ext = _extraction([_period(kwh=100, amount_mxn=200)])
        rate, conf = ext.derive_observed_mxn_per_kwh()
        assert rate == pytest.approx(2.0)
        assert conf == "low"

    def test_cero_bimestres_validos_da_none(self) -> None:
        ext = _extraction([])
        rate, conf = ext.derive_observed_mxn_per_kwh()
        assert rate is None
        assert conf == "low"


class TestObservedRateFiltering:
    def test_filtra_bimestre_estimado(self) -> None:
        """is_estimated=True NO debe contar para el promedio."""
        periods = [
            _period(kwh=100, amount_mxn=100, estimated=True),   # excluido
            _period(kwh=200, amount_mxn=400, estimated=False),  # 2.0
            _period(kwh=300, amount_mxn=600, estimated=False),  # 2.0
            _period(kwh=400, amount_mxn=800, estimated=False),  # 2.0
        ]
        ext = _extraction(periods)
        rate, conf = ext.derive_observed_mxn_per_kwh()
        assert rate == pytest.approx(2.0)
        assert conf == "medium"  # 3 limpios (estimado excluido)

    def test_filtra_bimestre_acumulado_dias_fuera_rango(self) -> None:
        """days_in_period >65 (acumulado) NO debe contar."""
        periods = [
            _period(kwh=600, amount_mxn=300, days=180),  # acumulado, excluido
            _period(kwh=200, amount_mxn=400, days=60),   # 2.0
            _period(kwh=200, amount_mxn=400, days=60),   # 2.0
        ]
        ext = _extraction(periods)
        rate, conf = ext.derive_observed_mxn_per_kwh()
        assert rate == pytest.approx(2.0)
        assert conf == "low"  # 2 limpios

    def test_filtra_amount_mxn_none(self) -> None:
        periods = [
            _period(kwh=100, amount_mxn=None),   # excluido
            _period(kwh=100, amount_mxn=120),    # 1.2
            _period(kwh=100, amount_mxn=120),    # 1.2
            _period(kwh=100, amount_mxn=120),    # 1.2
        ]
        ext = _extraction(periods)
        rate, conf = ext.derive_observed_mxn_per_kwh()
        assert rate == pytest.approx(1.2)
        assert conf == "medium"  # 3 limpios

    def test_filtra_kwh_cero(self) -> None:
        """kwh=0 evita división por cero."""
        periods = [
            _period(kwh=0, amount_mxn=50),       # excluido (kwh=0)
            _period(kwh=100, amount_mxn=120),    # 1.2
            _period(kwh=100, amount_mxn=120),    # 1.2
        ]
        ext = _extraction(periods)
        rate, conf = ext.derive_observed_mxn_per_kwh()
        assert rate == pytest.approx(1.2)
        assert conf == "low"  # 2 limpios

    def test_filtra_amount_negativo_o_cero(self) -> None:
        periods = [
            _period(kwh=100, amount_mxn=0),
            _period(kwh=100, amount_mxn=120),
            _period(kwh=100, amount_mxn=120),
        ]
        ext = _extraction(periods)
        rate, conf = ext.derive_observed_mxn_per_kwh()
        assert rate == pytest.approx(1.2)
        assert conf == "low"


class TestObservedRateRealisticScenarios:
    def test_caso_C1_tarifa_1_dominica(self) -> None:
        """Cliente residencial tarifa 1 con consumo típico CDMX."""
        # Tarifa 1 ~$0.81 MXN/kWh para básico/intermedio
        # 6 bimestres limpios con consumo ~250 kWh y monto ~$200
        periods = [
            _period(kwh=250, amount_mxn=205, days=60),
            _period(kwh=240, amount_mxn=196, days=61),
            _period(kwh=260, amount_mxn=214, days=59),
            _period(kwh=255, amount_mxn=209, days=60),
            _period(kwh=245, amount_mxn=200, days=60),
            _period(kwh=250, amount_mxn=205, days=60),
        ]
        ext = _extraction(periods)
        rate, conf = ext.derive_observed_mxn_per_kwh()
        # Esperamos rate ~0.82 MXN/kWh
        assert 0.7 < rate < 0.9
        assert conf == "high"

    def test_caso_dac_tarifa_alta(self) -> None:
        """Cliente DAC con tarifa alta ~$5.5 MXN/kWh."""
        periods = [_period(kwh=500, amount_mxn=2750, days=60) for _ in range(4)]
        ext = _extraction(periods)
        rate, conf = ext.derive_observed_mxn_per_kwh()
        assert rate == pytest.approx(5.5)
        assert conf == "high"


def test_round_trip_a_4_decimales() -> None:
    """El round preserva precisión razonable para tarifas CFE."""
    periods = [_period(kwh=100, amount_mxn=88.42, days=60) for _ in range(4)]
    ext = _extraction(periods)
    rate, _ = ext.derive_observed_mxn_per_kwh()
    assert rate == pytest.approx(0.8842, abs=0.0001)
