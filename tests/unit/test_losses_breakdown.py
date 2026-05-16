"""Tests para losses_breakdown — cascada de pérdidas instrumentada.

Cubre solo `build_breakdown_from_chain_results` (función pura) y los
defaults de `LossesAssumptions`. `instrumented_simulate` se prueba
indirectamente vía test_api.test_expert_estimate (requiere PVGIS y
está marcado @remote_data).
"""

import pytest

from solarscan_mx.pv_calculation.losses_breakdown import (
    STEP_CITATIONS,
    LossesAssumptions,
    LossesBreakdown,
    LossStep,
    build_breakdown_from_chain_results,
)


class TestLossesAssumptions:
    def test_defaults_son_nrel_pvwatts(self):
        a = LossesAssumptions()
        assert a.soiling_percent == 2.0
        assert a.mismatch_percent == 2.0
        assert a.wiring_dc_percent == 2.0
        assert a.lid_percent == 1.5
        assert a.transposition_model == "haydavies"

    def test_total_losses_para_pvwatts(self):
        """Suma para PVWatts losses block."""
        a = LossesAssumptions()
        # 2 + 3 + 2 + 2 + 0.5 + 1.5 + 1 + 3 + 0 = 15.0
        assert a.total_losses_percent_for_pvwatts() == pytest.approx(15.0)

    def test_override_individual(self):
        a = LossesAssumptions(soiling_percent=5.0, mismatch_percent=3.0)
        assert a.soiling_percent == 5.0
        assert a.mismatch_percent == 3.0
        assert a.wiring_dc_percent == 2.0  # default


class TestBuildBreakdownFromChainResults:
    def test_cascada_tiene_6_steps(self):
        result = build_breakdown_from_chain_results(
            capacity_kw=5.0,
            ghi_total_kwh_per_m2=1700,
            poa_total_kwh_per_m2=1850,
            dc_pre_loss_kwh=9000,
            dc_post_temp_kwh=8200,
            dc_post_pvwatts_losses_kwh=7900,
            ac_final_kwh=7340,
            assumptions=LossesAssumptions(),
        )
        assert len(result.steps) == 6
        step_ids = [s.step for s in result.steps]
        assert step_ids == [
            "ghi",
            "poa_transposition",
            "dc_stc",
            "dc_after_temp_loss",
            "dc_after_pvwatts_losses",
            "ac_final",
        ]

    def test_ghi_step_tiene_delta_zero(self):
        """El primer step (GHI) es el baseline → delta_percent debe ser 0."""
        result = build_breakdown_from_chain_results(
            capacity_kw=5.0,
            ghi_total_kwh_per_m2=1700,
            poa_total_kwh_per_m2=1850,
            dc_pre_loss_kwh=9000,
            dc_post_temp_kwh=8200,
            dc_post_pvwatts_losses_kwh=7900,
            ac_final_kwh=7340,
            assumptions=LossesAssumptions(),
        )
        assert result.steps[0].step == "ghi"
        assert result.steps[0].delta_percent == 0.0

    def test_poa_step_gana_cuando_poa_mayor_que_ghi(self):
        """Tilt favorable → POA > GHI → delta_percent positivo."""
        result = build_breakdown_from_chain_results(
            capacity_kw=5.0,
            ghi_total_kwh_per_m2=1700,
            poa_total_kwh_per_m2=1850,  # +8.8% sobre GHI
            dc_pre_loss_kwh=9000,
            dc_post_temp_kwh=8200,
            dc_post_pvwatts_losses_kwh=7900,
            ac_final_kwh=7340,
            assumptions=LossesAssumptions(),
        )
        poa_step = next(s for s in result.steps if s.step == "poa_transposition")
        assert poa_step.delta_percent > 0
        assert poa_step.delta_percent == pytest.approx(8.82, abs=0.1)

    def test_ac_final_step_es_ultimo_y_negativo(self):
        result = build_breakdown_from_chain_results(
            capacity_kw=5.0,
            ghi_total_kwh_per_m2=1700,
            poa_total_kwh_per_m2=1850,
            dc_pre_loss_kwh=9000,
            dc_post_temp_kwh=8200,
            dc_post_pvwatts_losses_kwh=7900,
            ac_final_kwh=7340,
            assumptions=LossesAssumptions(),
        )
        last = result.steps[-1]
        assert last.step == "ac_final"
        # AC pierde por inversor → delta_percent negativo
        assert last.delta_percent < 0

    def test_valor_final_coincide_con_ac_final_kwh(self):
        ac = 7340.0
        result = build_breakdown_from_chain_results(
            capacity_kw=5.0,
            ghi_total_kwh_per_m2=1700,
            poa_total_kwh_per_m2=1850,
            dc_pre_loss_kwh=9000,
            dc_post_temp_kwh=8200,
            dc_post_pvwatts_losses_kwh=7900,
            ac_final_kwh=ac,
            assumptions=LossesAssumptions(),
        )
        assert result.annual_kwh_final == ac
        assert result.steps[-1].value_kwh == ac

    def test_step_citation_corresponde_al_modelo_aplicado(self):
        """Cada step debe citar la fuente correcta según el modelo elegido."""
        a = LossesAssumptions(
            transposition_model="perez",
            cell_temp_model="sapm_open",
        )
        result = build_breakdown_from_chain_results(
            capacity_kw=5.0,
            ghi_total_kwh_per_m2=1700,
            poa_total_kwh_per_m2=1850,
            dc_pre_loss_kwh=9000,
            dc_post_temp_kwh=8200,
            dc_post_pvwatts_losses_kwh=7900,
            ac_final_kwh=7340,
            assumptions=a,
        )
        poa = next(s for s in result.steps if s.step == "poa_transposition")
        assert "Perez" in poa.source_citation
        temp = next(s for s in result.steps if s.step == "dc_after_temp_loss")
        assert "open_rack" in temp.source_citation


class TestStepCitations:
    def test_todas_las_keys_definidas(self):
        """Todas las opciones de modelo tienen su cita."""
        for model in ["isotropic", "haydavies", "reindl", "king", "perez"]:
            assert model in STEP_CITATIONS["poa_transposition"]
        for model in ["ashrae", "physical", "sapm", "martin_ruiz"]:
            assert model in STEP_CITATIONS["iam"]
        for model in ["sapm_close", "sapm_open", "sapm_insulated", "faiman", "pvsyst"]:
            assert model in STEP_CITATIONS["cell_temp"]


class TestLossStepDataclass:
    def test_estructura_basica(self):
        s = LossStep(
            step="test",
            label="Test step",
            value_kwh=1000,
            delta_percent=-5.0,
            model_applied="model",
            source_citation="source",
        )
        assert s.value_kwh == 1000
        assert s.delta_percent == -5.0


class TestLossesBreakdownDataclass:
    def test_default_empty(self):
        b = LossesBreakdown()
        assert b.steps == []
        assert b.annual_kwh_final == 0.0
