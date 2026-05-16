"""Tests para pr_iec61724 — PR según IEC 61724-1:2021.

Cubre:
- PR tradicional con casos conocidos.
- PR weather-corrected con T_cell != STC.
- Validación de inputs (capacity y POA positivos).
- Sanity checks de rango (PR razonable 0.6-0.95).
- Interpretación textual.
"""

import pytest

from solarscan_mx.pv_calculation.pr_iec61724 import (
    PRResult,
    compute_pr,
    interpret_pr,
)


class TestComputePR:
    def test_pr_traditional_caso_canonico(self):
        """Sistema típico residencial: 5 kWp, 1850 POA kWh/m², 7340 AC kWh.

        Y_f = 7340/5 = 1468 h
        Y_r = 1850 h
        PR = 1468/1850 ≈ 0.793 (rango bueno)
        """
        result = compute_pr(
            ac_annual_kwh=7340,
            poa_annual_kwh_per_m2=1850,
            capacity_kw=5.0,
            t_cell_avg_c=35.0,  # T cell promedio típico MX cálido
        )
        assert 0.78 < result.pr_traditional < 0.81
        assert isinstance(result, PRResult)

    def test_pr_weather_corrected_eleva_pr_cuando_t_cell_alta(self):
        """En sitios cálidos (T_cell > 25), el PR_wc debe ser MAYOR que el PR
        tradicional porque corrige por el descuento térmico.
        """
        result = compute_pr(
            ac_annual_kwh=7340,
            poa_annual_kwh_per_m2=1850,
            capacity_kw=5.0,
            t_cell_avg_c=45.0,  # caliente (Mérida)
            gamma_pdc=-0.004,
        )
        # ck = 1 + (-0.004)*(45-25) = 1 - 0.08 = 0.92
        # PR_wc = PR_tradicional / 0.92 > PR_tradicional
        assert result.pr_weather_corrected > result.pr_traditional
        assert result.ck_correction < 1.0

    def test_pr_weather_corrected_igual_cuando_t_cell_stc(self):
        """A T_cell = 25 °C, PR_wc = PR_tradicional (CK = 1)."""
        result = compute_pr(
            ac_annual_kwh=7340,
            poa_annual_kwh_per_m2=1850,
            capacity_kw=5.0,
            t_cell_avg_c=25.0,
        )
        assert result.ck_correction == pytest.approx(1.0)
        assert result.pr_weather_corrected == pytest.approx(result.pr_traditional)

    def test_yields_consistentes(self):
        """y_f = AC/capacity, y_r = POA (1 kW/m² = G_STC)."""
        result = compute_pr(
            ac_annual_kwh=8000,
            poa_annual_kwh_per_m2=2000,
            capacity_kw=5.0,
            t_cell_avg_c=30.0,
        )
        assert result.y_f == pytest.approx(8000 / 5.0)
        assert result.y_r == pytest.approx(2000)

    def test_capacity_cero_raises(self):
        with pytest.raises(ValueError, match="capacity_kw"):
            compute_pr(
                ac_annual_kwh=5000,
                poa_annual_kwh_per_m2=1800,
                capacity_kw=0,
                t_cell_avg_c=30,
            )

    def test_poa_cero_raises(self):
        with pytest.raises(ValueError, match="poa_annual_kwh_per_m2"):
            compute_pr(
                ac_annual_kwh=5000,
                poa_annual_kwh_per_m2=0,
                capacity_kw=5,
                t_cell_avg_c=30,
            )

    def test_pr_irreal_alto_raises(self):
        """Si AC > 1.2 × Y_r × capacity, el PR > 1.2 es físicamente imposible
        y el dataclass debe rechazar."""
        with pytest.raises(ValueError, match="pr_traditional fuera de rango"):
            compute_pr(
                ac_annual_kwh=100_000,  # absurdamente alto
                poa_annual_kwh_per_m2=1850,
                capacity_kw=5.0,
                t_cell_avg_c=30.0,
            )


class TestInterpretPR:
    @pytest.mark.parametrize(
        ("pr", "expected_keyword"),
        [
            (0.5, "bajo"),
            (0.7, "mejorable"),
            (0.82, "bueno"),
            (0.90, "excelente"),
            (1.0, "sospechoso"),
        ],
    )
    def test_interpretacion_por_rango(self, pr, expected_keyword):
        msg = interpret_pr(pr)
        assert expected_keyword in msg.lower()
