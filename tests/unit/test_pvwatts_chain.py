"""Unit tests para SystemSpec validation + simulate_annual monthly_kwh."""

from __future__ import annotations

import pandas as pd
import pytest

from solarscan_mx.pv_calculation.pvwatts_chain import (
    AnnualResult,
    SystemSpec,
    simulate_annual,
)


class TestSystemSpecValidation:
    def test_default_construction(self):
        sp = SystemSpec(capacity_kw=5.0)
        assert sp.tilt_deg == 20.0
        assert sp.azimuth_deg == 180.0
        # losses_frac default = 0.15 (suma de DEFAULT_PVWATTS_LOSSES).
        # Alineado con lo que pvwatts_chain.simulate_annual aplica
        # internamente y lo que pvgis_server pasa via loss=. Ver AUDIT-FULL
        # 2026-05-16 issue #2: el default 0.14 anterior generaba 1% de
        # discrepancia silenciosa entre los dos motores.
        assert sp.losses_frac == 0.15

    def test_zero_capacity_raises(self):
        with pytest.raises(ValueError, match="capacity_kw debe ser > 0"):
            SystemSpec(capacity_kw=0)

    def test_negative_capacity_raises(self):
        with pytest.raises(ValueError, match="capacity_kw debe ser > 0"):
            SystemSpec(capacity_kw=-3)

    def test_tilt_out_of_range(self):
        with pytest.raises(ValueError, match="tilt_deg"):
            SystemSpec(capacity_kw=5, tilt_deg=95)

    def test_azimuth_out_of_range(self):
        with pytest.raises(ValueError, match="azimuth_deg"):
            SystemSpec(capacity_kw=5, azimuth_deg=400)

    def test_losses_at_one_raises(self):
        with pytest.raises(ValueError, match="losses_frac"):
            SystemSpec(capacity_kw=5, losses_frac=1.0)


# ----------------------------------------------------------------------------
# L3 (Sprint L) — monthly_kwh distribution real desde PVGIS hourly→monthly
# ----------------------------------------------------------------------------


@pytest.fixture
def constant_tmy() -> pd.DataFrame:
    """TMY mínimo de 8760 horas con ghi/dni/dhi constantes.

    Adecuado para verificar invariantes mecánicos (len=12, suma ≈ anual),
    no para validar patrón estacional MX (eso requeriría modular ghi).
    """
    idx = pd.date_range("2020-01-01", periods=8760, freq="h", tz="UTC")
    return pd.DataFrame(
        {
            "ghi": 500.0,
            "dni": 400.0,
            "dhi": 100.0,
            "temp_air": 20.0,
            "wind_speed": 2.0,
        },
        index=idx,
    )


class TestMonthlyKwhDistribution:
    """Sprint L3 — verifica que AnnualResult.monthly_kwh sea correcta."""

    def test_monthly_kwh_default_empty_tuple_backwards_compat(self):
        """Construcciones anteriores (sin monthly_kwh) deben seguir funcionando."""
        r = AnnualResult(
            annual_kwh=7000.0,
            specific_yield_kwh_per_kw=1400.0,
            capacity_factor=0.16,
        )
        assert r.monthly_kwh == ()

    def test_monthly_kwh_explicit_tuple(self):
        """Construcción explícita con 12 valores."""
        twelve = tuple(float(i * 100) for i in range(1, 13))
        r = AnnualResult(
            annual_kwh=sum(twelve),
            specific_yield_kwh_per_kw=1500.0,
            capacity_factor=0.17,
            monthly_kwh=twelve,
        )
        assert len(r.monthly_kwh) == 12
        assert r.monthly_kwh == twelve

    def test_simulate_annual_returns_12_months(self, constant_tmy):
        """simulate_annual debe poblar exactamente 12 valores en monthly_kwh."""
        spec = SystemSpec(capacity_kw=5.0)
        result = simulate_annual(
            lat=19.43, lon=-99.13, system=spec, tmy=constant_tmy,
        )
        assert len(result.monthly_kwh) == 12

    def test_simulate_annual_sum_matches_annual(self, constant_tmy):
        """sum(monthly_kwh) debe coincidir con annual_kwh ±2% (redondeo)."""
        spec = SystemSpec(capacity_kw=5.0)
        result = simulate_annual(
            lat=19.43, lon=-99.13, system=spec, tmy=constant_tmy,
        )
        total = sum(result.monthly_kwh)
        # Tolerancia 0.5% — el redondeo a 1 decimal del API es upstream;
        # aquí trabajamos con floats sin redondear, así que la suma exacta
        # debería estar muy cerca.
        diff_pct = abs(total - result.annual_kwh) / result.annual_kwh
        assert diff_pct < 0.005, (
            f"sum(monthly_kwh)={total} vs annual_kwh={result.annual_kwh} "
            f"diferencia {diff_pct * 100:.3f}%"
        )

    def test_simulate_annual_january_more_than_february(self, constant_tmy):
        """Con TMY constante, enero (31 días) debe generar > febrero (29 días bisiesto)."""
        # NOTA: el fixture usa 2020 que ES bisiesto → feb tiene 29 días.
        # Aún así enero tiene 31 días → debería generar más.
        spec = SystemSpec(capacity_kw=5.0)
        result = simulate_annual(
            lat=19.43, lon=-99.13, system=spec, tmy=constant_tmy,
        )
        jan, feb = result.monthly_kwh[0], result.monthly_kwh[1]
        assert jan > feb, (
            f"enero ({jan} kWh, 31 días) debería superar febrero ({feb} kWh, 29 días)"
        )

    def test_simulate_annual_all_months_positive(self, constant_tmy):
        """Con TMY constante (ghi>0 todo el año), ningún mes puede ser 0."""
        spec = SystemSpec(capacity_kw=5.0)
        result = simulate_annual(
            lat=19.43, lon=-99.13, system=spec, tmy=constant_tmy,
        )
        for i, m_kwh in enumerate(result.monthly_kwh):
            assert m_kwh > 0, f"mes {i + 1} kWh debería ser > 0, fue {m_kwh}"
