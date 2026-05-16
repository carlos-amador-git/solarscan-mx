"""Sprint E0 — Temperature Model Investigation (followup).

Test si cambiando el `temperature_model_parameters` reduce el bias.
El módulo `pvwatts_chain.py` usa `SAPM["close_mount_glass_glass"]` que
representa peor disipación térmica (panel pegado al techo). PVGIS
server-side podría usar `open_rack_glass_glass` o algo distinto.

Diferencia esperada: 3-7% en climas cálidos.

Uso:
    .venv/bin/python tools/temp_model_investigation.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from pvlib.location import Location
from pvlib.modelchain import ModelChain
from pvlib.pvsystem import PVSystem
from pvlib.temperature import TEMPERATURE_MODEL_PARAMETERS

from solarscan_mx.pv_calculation.pvgis_server import (
    simulate_annual_pvgis_server,
)
from solarscan_mx.pv_calculation.pvgis_tmy import get_tmy
from solarscan_mx.pv_calculation.pvwatts_chain import SystemSpec

CITIES = [
    ("CDMX", 19.43, -99.13),
    ("Mérida", 20.97, -89.62),
    ("Tijuana", 32.51, -117.04),
]

# Modelos SAPM disponibles
TEMP_MODELS = [
    ("sapm", "open_rack_glass_glass"),
    ("sapm", "close_mount_glass_glass"),
    ("sapm", "open_rack_glass_polymer"),
    ("sapm", "insulated_back_glass_polymer"),
]

SYSTEM = SystemSpec(capacity_kw=5.0, tilt_deg=20.0, azimuth_deg=180.0)


def simulate(lat, lon, tmy, family, key):
    location = Location(latitude=lat, longitude=lon, tz="UTC")
    pdc0_w = SYSTEM.capacity_kw * 1000.0
    pv_system = PVSystem(
        surface_tilt=SYSTEM.tilt_deg,
        surface_azimuth=SYSTEM.azimuth_deg,
        module_parameters={"pdc0": pdc0_w, "gamma_pdc": -0.004},
        inverter_parameters={"pdc0": pdc0_w, "eta_inv_nom": SYSTEM.inverter_eff},
        temperature_model_parameters=TEMPERATURE_MODEL_PARAMETERS[family][key],
        losses_parameters={
            "soiling": 2, "shading": 3, "snow": 0, "mismatch": 2,
            "wiring": 2, "connections": 0.5, "lid": 1.5,
            "nameplate_rating": 1, "age": 0, "availability": 3,
        },
    )
    chain = ModelChain(
        pv_system, location,
        aoi_model="physical", spectral_model="no_loss",
        losses_model="pvwatts",
    )
    chain.run_model(tmy)
    return float(chain.results.ac.fillna(0).sum() / 1000.0)


def main():
    results = {"cities": []}
    for name, lat, lon in CITIES:
        print(f"\n=== {name} ===", file=sys.stderr)
        tmy = get_tmy(lat, lon)
        ref = simulate_annual_pvgis_server(lat=lat, lon=lon, system=SYSTEM).annual_kwh
        print(f"PVGIS-server ref: {ref:.1f}", file=sys.stderr)
        city_r = {"name": name, "lat": lat, "lon": lon,
                  "pvgis_server_kwh": round(ref, 1), "models": {}}
        for family, key in TEMP_MODELS:
            label = f"{family}/{key}"
            try:
                kwh = simulate(lat, lon, tmy, family, key)
                bias_pct = (kwh - ref) / ref * 100
                city_r["models"][label] = {
                    "kwh": round(kwh, 1),
                    "bias_percent": round(bias_pct, 2),
                }
                print(f"  {label:42s} → {kwh:7.1f} ({bias_pct:+6.2f}%)", file=sys.stderr)
            except (ValueError, KeyError) as e:
                city_r["models"][label] = {"error": str(e)}
                print(f"  {label:42s} → ERROR: {e}", file=sys.stderr)
        results["cities"].append(city_r)

    out = Path(".context/TEMP-MODEL-INVESTIGATION.json")
    out.write_text(json.dumps(results, indent=2, ensure_ascii=False))
    print(f"\nJSON: {out}", file=sys.stderr)


if __name__ == "__main__":
    main()
