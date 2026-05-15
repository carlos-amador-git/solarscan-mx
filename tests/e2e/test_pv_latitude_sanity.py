"""Test crítico: la generación PV DEBE variar con latitud y clima.

Este test es el canario que distingue solarscan-mx de sunscan-app.
Sunscan-app daba ~8800 kWh constantes desde Bogotá hasta Londres — síntoma
de que no usaba un modelo físico real. Aquí validamos que kWh varía
de manera consistente con la latitud y el recurso solar local.
"""

from __future__ import annotations

import pytest

from solarscan_mx.pv_calculation.pvgis_tmy import get_tmy
from solarscan_mx.pv_calculation.pvwatts_chain import SystemSpec, simulate_annual


@pytest.mark.remote_data
@pytest.mark.slow
def test_kwh_realistic_in_multiple_mexican_climates():
    """Validamos rango realista de yield en 3 climas MX distintos.

    No asumimos un orden específico (clima costero seco como Tijuana puede
    superar tropical húmedo por bajas pérdidas térmicas). Solo que TODOS caigan
    en rango físicamente posible para PV residencial moderna.
    """
    system = SystemSpec(capacity_kw=5.0, tilt_deg=20.0, azimuth_deg=180.0)

    cities = {
        "Nicolás Romero": (19.62, -99.32),
        "Mérida": (20.97, -89.62),
        "Tijuana": (32.51, -117.04),
    }

    yields = {}
    for name, (lat, lon) in cities.items():
        tmy = get_tmy(lat, lon)
        result = simulate_annual(lat, lon, system, tmy)
        yields[name] = result.specific_yield_kwh_per_kw
        assert 1300 < result.specific_yield_kwh_per_kw < 2200, (
            f"{name}: yield {result.specific_yield_kwh_per_kw:.0f} fuera del rango MX"
        )

    # Los tres yields no son idénticos (sunscan-app fallaba este punto).
    spread = max(yields.values()) - min(yields.values())
    assert spread > 100, (
        f"Los 3 climas MX no diferencian yield (spread {spread:.0f} kWh/kWp). "
        f"Sospechoso — modelo podría estar ignorando clima local."
    )


@pytest.mark.remote_data
@pytest.mark.slow
def test_kwh_differs_significantly_between_mexico_and_london():
    """Distingue claramente generación en MX vs latitud alta nórdica.

    Sunscan-app daba el mismo kWh en Londres que en Mérida. Eso es físicamente
    imposible. Acá lo verificamos.
    """
    system = SystemSpec(capacity_kw=5.0, tilt_deg=20.0, azimuth_deg=180.0)

    nicolas_romero = simulate_annual(
        19.62, -99.32, system, get_tmy(19.62, -99.32)
    )
    london = simulate_annual(
        51.51, -0.13, system, get_tmy(51.51, -0.13)
    )

    # Diferencia debe ser significativa: México ≥40% más generación que Londres
    ratio = nicolas_romero.annual_kwh / london.annual_kwh
    assert ratio >= 1.4, (
        f"Esperado ratio MX/Londres ≥ 1.4, obtenido {ratio:.2f} "
        f"(Nicolás Romero={nicolas_romero.annual_kwh:.0f}, Londres={london.annual_kwh:.0f})"
    )


@pytest.mark.remote_data
@pytest.mark.slow
def test_specific_yield_in_realistic_range_mexico():
    """Yield específico (kWh/kWp/año) en MX debe estar en 1300–2100.

    Referencia: NREL PVWatts y reportes IRENA para MX residencial.
    Sunscan-app daba ~1760 sin importar la ubicación — sospechoso por constante.
    """
    system = SystemSpec(capacity_kw=5.0)
    result = simulate_annual(19.62, -99.32, system, get_tmy(19.62, -99.32))
    assert 1300 < result.specific_yield_kwh_per_kw < 2100, (
        f"Yield Nicolás Romero fuera de rango realista: "
        f"{result.specific_yield_kwh_per_kw:.0f} kWh/kWp"
    )
