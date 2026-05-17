"""Unit tests para SystemSpec validation."""

from __future__ import annotations

import pytest

from solarscan_mx.pv_calculation.pvwatts_chain import SystemSpec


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
