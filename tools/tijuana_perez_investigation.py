"""Sprint E0 — Tijuana Gap Investigation.

Hipótesis (Gemini cross-audit 2026-05-16):
    El sesgo +33% Tijuana de pvwatts_chain vs PVGIS server-side se debe
    al modelo de transposición difusa por defecto en pvlib ModelChain.
    El default es 'haydavies'. Cambiar a 'perez' (Perez et al. 1990,
    Solar Energy 44(5):271) debería reducir el bias significativamente.

Razón física:
    En climas con alta fracción de irradiancia difusa (Tijuana: bruma
    marina + alta humedad invernal), modelos isotrópicos/haydavies
    sobreestiman la POA porque no capturan la anisotropía del cielo
    (brightness circumsolar + horizon brightening). Perez modela ambos
    explícitamente.

Salida:
    Tabla comparativa para CDMX/Mérida/Tijuana con cada modelo:
    isotropic, haydavies, reindl, king, perez.
    Genera .context/TIJUANA-GAP-INVESTIGATION.md.

Uso:
    .venv/bin/python tools/tijuana_perez_investigation.py
    .venv/bin/python tools/tijuana_perez_investigation.py --offline
        (usa cache PVGIS-TMY si está disponible)
"""

from __future__ import annotations

import argparse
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

TRANSPOSITION_MODELS = [
    "isotropic",
    "haydavies",
    "reindl",
    "king",
    "perez",
]

# Sistema canónico para todos los casos (mantiene comparabilidad)
SYSTEM = SystemSpec(
    capacity_kw=5.0,
    tilt_deg=20.0,
    azimuth_deg=180.0,
    losses_frac=0.14,
    inverter_eff=0.96,
)


def simulate_with_model(
    lat: float,
    lon: float,
    system: SystemSpec,
    tmy: pd.DataFrame,
    transposition_model: str,
) -> float:
    """Igual a pvwatts_chain.simulate_annual pero con transposition_model explícito."""
    location = Location(latitude=lat, longitude=lon, tz="UTC")
    pdc0_w = system.capacity_kw * 1000.0
    pv_system = PVSystem(
        surface_tilt=system.tilt_deg,
        surface_azimuth=system.azimuth_deg,
        module_parameters={"pdc0": pdc0_w, "gamma_pdc": -0.004},
        inverter_parameters={"pdc0": pdc0_w, "eta_inv_nom": system.inverter_eff},
        temperature_model_parameters=TEMPERATURE_MODEL_PARAMETERS["sapm"][
            "close_mount_glass_glass"
        ],
        losses_parameters={
            "soiling": 2, "shading": 3, "snow": 0, "mismatch": 2,
            "wiring": 2, "connections": 0.5, "lid": 1.5,
            "nameplate_rating": 1, "age": 0, "availability": 3,
        },
    )

    chain = ModelChain(
        pv_system,
        location,
        aoi_model="physical",
        spectral_model="no_loss",
        losses_model="pvwatts",
        transposition_model=transposition_model,
    )
    chain.run_model(tmy)
    ac_kwh = chain.results.ac.fillna(0).sum() / 1000.0
    return float(ac_kwh)


def pvgis_server_for(lat: float, lon: float) -> float:
    """Obtiene la referencia PVGIS-server (PVcalc API) para comparar."""
    resp = simulate_annual_pvgis_server(lat=lat, lon=lon, system=SYSTEM)
    return resp.annual_kwh


def run() -> dict:
    """Ejecuta el experimento y devuelve un dict con todos los resultados."""
    results: dict = {"cities": []}

    for city in CITIES:
        print(f"\n=== {city.name} (lat={city.lat}, lon={city.lon}) ===", file=sys.stderr)
        tmy = get_tmy(city.lat, city.lon)
        ref_pvgis = pvgis_server_for(city.lat, city.lon)

        city_result: dict = {
            "name": city.name,
            "lat": city.lat,
            "lon": city.lon,
            "pvgis_server_kwh": round(ref_pvgis, 1),
            "models": {},
        }

        for model in TRANSPOSITION_MODELS:
            try:
                kwh = simulate_with_model(city.lat, city.lon, SYSTEM, tmy, model)
                bias_kwh = kwh - ref_pvgis
                bias_pct = (bias_kwh / ref_pvgis) * 100.0
                city_result["models"][model] = {
                    "kwh": round(kwh, 1),
                    "bias_kwh": round(bias_kwh, 1),
                    "bias_percent": round(bias_pct, 2),
                }
                print(
                    f"  {model:12s} → {kwh:7.1f} kWh "
                    f"(bias {bias_pct:+6.2f}%)",
                    file=sys.stderr,
                )
            except (ValueError, KeyError, RuntimeError) as e:  # noqa: BLE001
                city_result["models"][model] = {"error": str(e)}
                print(f"  {model:12s} → ERROR: {e}", file=sys.stderr)

        results["cities"].append(city_result)

    return results


def write_report(results: dict, output: Path) -> None:
    """Escribe el reporte Markdown con la tabla comparativa."""
    lines = [
        "# TIJUANA-GAP-INVESTIGATION — Sprint E0",
        "",
        "**Fecha:** 2026-05-16 | **Hipótesis (Gemini cross-audit):**",
        "el bias +33% Tijuana viene del modelo de transposición difusa.",
        "",
        "## Configuración del experimento",
        "",
        f"- Sistema canónico: {SYSTEM.capacity_kw} kWp, tilt {SYSTEM.tilt_deg}°, ",
        f"  azimut {SYSTEM.azimuth_deg}°, losses {SYSTEM.losses_frac*100:.0f}%.",
        "- Referencia: PVGIS server-side (PVcalc API) misma config.",
        "- Modelos comparados: " + ", ".join(TRANSPOSITION_MODELS) + ".",
        "- Ciudades: " + ", ".join(c.name for c in CITIES) + ".",
        "",
        "## Resultados",
        "",
    ]

    # Tabla por ciudad
    for city in results["cities"]:
        lines.append(f"### {city['name']} — PVGIS-server ref: {city['pvgis_server_kwh']:.1f} kWh/año")
        lines.append("")
        lines.append("| Modelo | kWh anual | Bias kWh | Bias % |")
        lines.append("|---|---:|---:|---:|")
        for model in TRANSPOSITION_MODELS:
            m = city["models"].get(model, {})
            if "error" in m:
                lines.append(f"| {model} | — | — | ERROR: {m['error']} |")
            else:
                lines.append(
                    f"| {model} | {m['kwh']:.1f} | {m['bias_kwh']:+.1f} | {m['bias_percent']:+.2f}% |"
                )
        lines.append("")

    # Conclusiones programáticas
    lines.append("## Conclusión automática")
    lines.append("")
    for city in results["cities"]:
        valid = {k: v for k, v in city["models"].items() if "error" not in v}
        if not valid:
            continue
        best = min(valid.items(), key=lambda kv: abs(kv[1]["bias_percent"]))
        lines.append(
            f"- **{city['name']}**: modelo con menor |bias|: "
            f"**{best[0]}** ({best[1]['bias_percent']:+.2f}%)."
        )
    lines.append("")

    lines.append("## Decisión")
    lines.append("")
    lines.append(
        "Si **perez** es consistentemente el mejor (o cuasi mejor) en las 3 "
        "ciudades, será el default del nuevo endpoint `/v1/expert-estimate` "
        "y eventualmente del `/estimate` actual."
    )
    lines.append("")
    lines.append("Si el bias residual con Perez sigue siendo > 10%, el plan E1 ")
    lines.append("debe documentarlo honestamente en la methodology section y ")
    lines.append("ofrecer al experto los hourly data raw para diagnóstico.")
    lines.append("")

    output.write_text("\n".join(lines), encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--output",
        type=Path,
        default=Path(".context/TIJUANA-GAP-INVESTIGATION.md"),
    )
    parser.add_argument(
        "--json-out",
        type=Path,
        default=Path(".context/TIJUANA-GAP-INVESTIGATION.json"),
    )
    args = parser.parse_args()

    results = run()
    args.json_out.parent.mkdir(parents=True, exist_ok=True)
    args.json_out.write_text(json.dumps(results, indent=2, ensure_ascii=False))
    write_report(results, args.output)
    print(f"\nReporte: {args.output}", file=sys.stderr)
    print(f"JSON: {args.json_out}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
