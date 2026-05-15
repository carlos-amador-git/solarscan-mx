"""Tests Deuda C — cobertura de pvgis_server.py.

Este módulo es un motor PV ALTERNATIVO reservado para diagnóstico futuro
(blocker P0.3 — revisión por experto humano). NO se usa en producción hoy.

Los tests mockean `pvlib.iotools.get_pvgis_hourly` para no pegar PVGIS real
en CI. La integración real se validará cuando el experto humano la active.
"""

from __future__ import annotations

import pandas as pd
import pytest

from solarscan_mx.pv_calculation.pvgis_server import simulate_annual_pvgis_server
from solarscan_mx.pv_calculation.pvwatts_chain import SystemSpec


def _fake_hourly_df(annual_kwh: float) -> pd.DataFrame:
    """Construye un DataFrame con columna P (en watts) que suma `annual_kwh` kWh."""
    n = 8760  # horas en un año
    wh_per_hour = (annual_kwh * 1000.0) / n
    return pd.DataFrame(
        {"P": [wh_per_hour] * n},
        index=pd.date_range("2020-01-01", periods=n, freq="h"),
    )


class TestSimulateAnnualPVGISServer:
    """Reemplaza get_pvgis_hourly por un stub determinista."""

    def test_devuelve_annual_result_correcto(self, monkeypatch) -> None:
        def fake_get_pvgis_hourly(**kwargs):
            return _fake_hourly_df(annual_kwh=8000.0), {"meta": "stub"}

        monkeypatch.setattr(
            "pvlib.iotools.get_pvgis_hourly", fake_get_pvgis_hourly
        )
        system = SystemSpec(capacity_kw=5.0, tilt_deg=20.0, azimuth_deg=180.0)
        result = simulate_annual_pvgis_server(19.62, -99.32, system)

        assert result.annual_kwh == pytest.approx(8000.0, rel=1e-3)
        # specific_yield = 8000 / 5 = 1600 kWh/kWp
        assert result.specific_yield_kwh_per_kw == pytest.approx(1600.0, rel=1e-3)
        # capacity_factor = 8000 / (5 * 8760) = 0.1826
        assert result.capacity_factor == pytest.approx(0.1826, abs=0.001)

    def test_pvlib_azimuth_180_se_traduce_a_pvgis_0(self, monkeypatch) -> None:
        """pvlib azimuth=180 (sur) → PVGIS azimuth=0 (sur, convención distinta)."""
        captured: dict = {}

        def fake_get_pvgis_hourly(**kwargs):
            captured.update(kwargs)
            return _fake_hourly_df(5000.0), {}

        monkeypatch.setattr(
            "pvlib.iotools.get_pvgis_hourly", fake_get_pvgis_hourly
        )
        system = SystemSpec(capacity_kw=5.0, azimuth_deg=180.0)
        simulate_annual_pvgis_server(20.0, -100.0, system)

        # pvgis_azimuth = ((180 - 180) + 180) % 360 - 180 = 0
        assert captured["surface_azimuth"] == 0

    def test_pvlib_azimuth_90_este_se_traduce_a_pvgis_minus_90(
        self, monkeypatch
    ) -> None:
        """pvlib 90 (este) → PVGIS -90 (este)."""
        captured: dict = {}

        def fake_get_pvgis_hourly(**kwargs):
            captured.update(kwargs)
            return _fake_hourly_df(5000.0), {}

        monkeypatch.setattr(
            "pvlib.iotools.get_pvgis_hourly", fake_get_pvgis_hourly
        )
        system = SystemSpec(capacity_kw=5.0, azimuth_deg=90.0)
        simulate_annual_pvgis_server(20.0, -100.0, system)

        # pvgis_azimuth = ((90 - 180) + 180) % 360 - 180 = 0 - 180 = -90
        # Pero por el modulo: ((-90) + 180) % 360 - 180 = 90 % 360 - 180 = 90 - 180 = -90
        assert captured["surface_azimuth"] == -90

    def test_pvlib_azimuth_270_oeste_se_traduce_a_pvgis_90(
        self, monkeypatch
    ) -> None:
        """pvlib 270 (oeste) → PVGIS 90 (oeste)."""
        captured: dict = {}

        def fake_get_pvgis_hourly(**kwargs):
            captured.update(kwargs)
            return _fake_hourly_df(5000.0), {}

        monkeypatch.setattr(
            "pvlib.iotools.get_pvgis_hourly", fake_get_pvgis_hourly
        )
        system = SystemSpec(capacity_kw=5.0, azimuth_deg=270.0)
        simulate_annual_pvgis_server(20.0, -100.0, system)

        # ((270 - 180) + 180) % 360 - 180 = 270 % 360 - 180 = 270 - 180 = 90
        assert captured["surface_azimuth"] == 90

    def test_losses_se_pasa_como_porcentaje(self, monkeypatch) -> None:
        """SystemSpec.losses_frac=0.14 (decimal) → PVGIS loss=14.0 (porcentaje)."""
        captured: dict = {}

        def fake_get_pvgis_hourly(**kwargs):
            captured.update(kwargs)
            return _fake_hourly_df(5000.0), {}

        monkeypatch.setattr(
            "pvlib.iotools.get_pvgis_hourly", fake_get_pvgis_hourly
        )
        system = SystemSpec(capacity_kw=5.0, losses_frac=0.14)
        simulate_annual_pvgis_server(20.0, -100.0, system)

        assert captured["loss"] == pytest.approx(14.0)

    def test_pvcalculation_siempre_true(self, monkeypatch) -> None:
        """Aseguramos que se solicita el modo PV calc, no solo irradiancia."""
        captured: dict = {}

        def fake_get_pvgis_hourly(**kwargs):
            captured.update(kwargs)
            return _fake_hourly_df(5000.0), {}

        monkeypatch.setattr(
            "pvlib.iotools.get_pvgis_hourly", fake_get_pvgis_hourly
        )
        system = SystemSpec(capacity_kw=5.0)
        simulate_annual_pvgis_server(20.0, -100.0, system)

        assert captured["pvcalculation"] is True

    def test_year_default_2020(self, monkeypatch) -> None:
        captured: dict = {}

        def fake_get_pvgis_hourly(**kwargs):
            captured.update(kwargs)
            return _fake_hourly_df(5000.0), {}

        monkeypatch.setattr(
            "pvlib.iotools.get_pvgis_hourly", fake_get_pvgis_hourly
        )
        system = SystemSpec(capacity_kw=5.0)
        simulate_annual_pvgis_server(20.0, -100.0, system)

        assert captured["start"] == 2020
        assert captured["end"] == 2020

    def test_year_explicito_se_respeta(self, monkeypatch) -> None:
        captured: dict = {}

        def fake_get_pvgis_hourly(**kwargs):
            captured.update(kwargs)
            return _fake_hourly_df(5000.0), {}

        monkeypatch.setattr(
            "pvlib.iotools.get_pvgis_hourly", fake_get_pvgis_hourly
        )
        system = SystemSpec(capacity_kw=5.0)
        simulate_annual_pvgis_server(20.0, -100.0, system, year=2018)

        assert captured["start"] == 2018
        assert captured["end"] == 2018
