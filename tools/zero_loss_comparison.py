"""Sprint F3 — Zero-Loss Comparison (Gemini punto ciego A).

Hipótesis (Gemini cross-audit 2026-05-16 AUDIT-FULL):
    El TMY de PVGIS que descargamos para `pvwatts_chain.simulate_annual`
    podría ya tener pérdidas atmosféricas/ground assimiladas. Si
    aplicamos adicionalmente `losses_parameters` (~15%), estamos
    contando dos veces. Eso explicaría parte del bias positivo
    +13-33% vs PVGIS server-side.

Test reproducible:
    Correr simulación en AMBOS motores con `losses=0` (zero-loss).
    - Si en zero-loss el gap persiste → el bug está en irradiancia/T_cell.
    - Si en zero-loss coinciden → el bug está en la cadena de pérdidas
      (probable doble contabilidad).

Salida:
    .context/ZERO-LOSS-COMPARISON.md y .json.

Uso:
    .venv/bin/python tools/zero_loss_comparison.py
"""

from __future__ import annotations

import json
import sys
from dataclasses import dataclass
from pathlib import Path

import pandas as pd
from pvlib.location import Location
from pvlib.modelchain import ModelChain
from pvlib.pvsystem import PVSystem
from pvlib.temperature import TEMPERATURE_MODEL_PARAMETERS

from solarscan_mx.pv_calculation.pvgis_server import (
    simulate_annual_pvgis_server,
)
from solarscan_mx.pv_calculation.pvgis_tmy import get_tmy
from solarscan_mx.pv_calculation.pvwatts_chain import SystemSpec


@dataclass(frozen=True)
class City:
    name: str
    lat: float
    lon: float


CITIES = [
    City("CDMX", 19.43, -99.13),
    City("Mérida", 20.97, -89.62),
    City("Tijuana", 32.51, -117.04),
]

# Configuraciones a comparar
SCENARIOS = [
    ("with_losses_15pct", 0.15),  # baseline actual
    ("zero_loss", 0.0),            # zero-loss isolation test
    ("with_losses_14pct", 0.14),   # config histórica pre-F1 (referencia)
]


def simulate_pvlib_local(lat: float, lon: float, tmy: pd.DataFrame, losses_frac: float) -> float:
    """Réplica de pvwatts_chain.simulate_annual pero con losses_frac parametrizado.

    El truco: dividir las pérdidas proporcionalmente entre las 10 categorías
    del PVWatts losses block.
    """
    capacity_kw = 5.0
    location = Location(latitude=lat, longitude=lon, tz="UTC")
    pdc0_w = capacity_kw * 1000.0

    # Distribuir losses_frac proporcionalmente al breakdown de referencia.
    # Si losses_frac=0, todos los componentes son 0 (zero-loss real).
    if losses_frac > 0:
        # Proporciones del breakdown actual (suma = 15%)
        breakdown = {
            "soiling": 2.0 / 15.0,
            "shading": 3.0 / 15.0,
            "snow": 0.0,
            "mismatch": 2.0 / 15.0,
            "wiring": 2.0 / 15.0,
            "connections": 0.5 / 15.0,
            "lid": 1.5 / 15.0,
            "nameplate_rating": 1.0 / 15.0,
            "age": 0.0,
            "availability": 3.0 / 15.0,
        }
        total_pct = losses_frac * 100
        losses_parameters = {k: v * total_pct for k, v in breakdown.items()}
    else:
        losses_parameters = {
            "soiling": 0, "shading": 0, "snow": 0, "mismatch": 0,
            "wiring": 0, "connections": 0, "lid": 0,
            "nameplate_rating": 0, "age": 0, "availability": 0,
        }

    pv_system = PVSystem(
        surface_tilt=20.0,
        surface_azimuth=180.0,
        module_parameters={"pdc0": pdc0_w, "gamma_pdc": -0.004},
        inverter_parameters={"pdc0": pdc0_w, "eta_inv_nom": 0.96},
        temperature_model_parameters=TEMPERATURE_MODEL_PARAMETERS["sapm"][
            "close_mount_glass_glass"
        ],
        losses_parameters=losses_parameters,
    )

    chain = ModelChain(
        pv_system, location,
        aoi_model="physical", spectral_model="no_loss",
        losses_model="pvwatts",
    )
    chain.run_model(tmy)
    return float(chain.results.ac.fillna(0).sum() / 1000.0)


def simulate_pvgis_server(lat: float, lon: float, losses_frac: float) -> float:
    """PVGIS server-side con losses_frac parametrizado."""
    system = SystemSpec(
        capacity_kw=5.0, tilt_deg=20.0, azimuth_deg=180.0,
        losses_frac=losses_frac if losses_frac > 0 else 1e-6,
    )
    return simulate_annual_pvgis_server(lat=lat, lon=lon, system=system).annual_kwh


def run() -> dict:
    results: dict = {"cities": []}
    for city in CITIES:
        print(f"\n=== {city.name} ===", file=sys.stderr)
        tmy = get_tmy(city.lat, city.lon)
        city_result: dict = {"name": city.name, "lat": city.lat, "lon": city.lon, "scenarios": {}}

        for scenario_name, losses in SCENARIOS:
            local_kwh = simulate_pvlib_local(city.lat, city.lon, tmy, losses)
            server_kwh = simulate_pvgis_server(city.lat, city.lon, losses)
            bias_kwh = local_kwh - server_kwh
            bias_pct = (bias_kwh / server_kwh * 100) if server_kwh > 0 else 0.0
            city_result["scenarios"][scenario_name] = {
                "losses_frac": losses,
                "local_pvlib_kwh": round(local_kwh, 1),
                "pvgis_server_kwh": round(server_kwh, 1),
                "bias_kwh": round(bias_kwh, 1),
                "bias_percent": round(bias_pct, 2),
            }
            print(
                f"  {scenario_name:25s} | local={local_kwh:7.1f} server={server_kwh:7.1f} "
                f"| bias {bias_pct:+6.2f}%",
                file=sys.stderr,
            )

        results["cities"].append(city_result)
    return results


def write_report(results: dict, output: Path) -> None:
    lines = [
        "# ZERO-LOSS-COMPARISON — Sprint F3",
        "",
        "**Fecha:** 2026-05-16 | **Hipótesis (Gemini cross-audit):**",
        "el bias positivo vs PVGIS-server podría venir de doble contabilidad",
        "de pérdidas — PVGIS-TMY puede ya incluir mermas atmosféricas, y al",
        "aplicarle nuestros `losses_parameters` (~15%) duplicamos.",
        "",
        "## Configuración del experimento",
        "",
        "- Sistema canónico: 5 kWp, tilt 20°, azimut 180°.",
        "- 3 escenarios × 3 ciudades.",
        "- Escenarios:",
        "  · `zero_loss` (0% pérdidas) → si el gap PERSISTE en zero-loss,",
        "    el bug está en irradiancia/T_cell, NO en doble contabilidad.",
        "  · `with_losses_15pct` (baseline F1+).",
        "  · `with_losses_14pct` (referencia histórica pre-F1).",
        "",
        "## Resultados",
        "",
    ]
    for city in results["cities"]:
        lines.append(f"### {city['name']}")
        lines.append("")
        lines.append("| Escenario | Local pvlib | PVGIS server | Δ kWh | Bias % |")
        lines.append("|---|---:|---:|---:|---:|")
        for sc_name, _ in SCENARIOS:
            sc = city["scenarios"].get(sc_name, {})
            if not sc:
                continue
            lines.append(
                f"| {sc_name} | {sc['local_pvlib_kwh']:.1f} | "
                f"{sc['pvgis_server_kwh']:.1f} | {sc['bias_kwh']:+.1f} | "
                f"{sc['bias_percent']:+.2f}% |"
            )
        lines.append("")

    lines.append("## Conclusión automática")
    lines.append("")
    for city in results["cities"]:
        zero = city["scenarios"].get("zero_loss", {})
        loaded = city["scenarios"].get("with_losses_15pct", {})
        if not zero or not loaded:
            continue
        zero_bias = zero.get("bias_percent", 0)
        loaded_bias = loaded.get("bias_percent", 0)
        delta = loaded_bias - zero_bias
        lines.append(
            f"- **{city['name']}**: bias zero-loss = {zero_bias:+.2f}%, "
            f"bias con pérdidas 15% = {loaded_bias:+.2f}%, "
            f"diferencia atribuible a pérdidas = {delta:+.2f}%."
        )
    lines.append("")
    lines.append("## Interpretación")
    lines.append("")
    lines.append(
        "Si el bias en `zero_loss` es **bajo (<5%)**, el bug está en la "
        "cadena de pérdidas → corregir aplicación de losses_parameters."
    )
    lines.append("")
    lines.append(
        "Si el bias en `zero_loss` es **alto (>10%)**, el problema está en "
        "irradiancia/T_cell aguas arriba → revisar IAM, transposition, "
        "temperature model, gamma_pdc."
    )
    lines.append("")
    lines.append(
        "Si el bias **crece** notablemente al aplicar pérdidas (delta > 5%), "
        "hay doble contabilidad — PVGIS-TMY ya tiene asumidas algunas mermas."
    )
    lines.append("")
    output.write_text("\n".join(lines), encoding="utf-8")


def main() -> int:
    results = run()
    out_md = Path(".context/ZERO-LOSS-COMPARISON.md")
    out_json = Path(".context/ZERO-LOSS-COMPARISON.json")
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(results, indent=2, ensure_ascii=False))
    write_report(results, out_md)
    print(f"\nReporte: {out_md}", file=sys.stderr)
    print(f"JSON: {out_json}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
