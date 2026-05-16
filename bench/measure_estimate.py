"""Benchmark de latencia `/estimate` — Sprint 7 (P1.4).

Asume backend FastAPI corriendo en localhost:8000. Lanza N peticiones
sincrónicas (warmup + medición) contra los 3 presets y reporta p50/p95/p99.

Uso:
    .venv/bin/uvicorn solarscan_mx.api.main:app --port 8000 &   # en otra terminal
    .venv/bin/python bench/measure_estimate.py --samples 10

Sale JSON a stdout para integración con CI/reportes.
"""
from __future__ import annotations

import argparse
import json
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from statistics import median


PRESETS = [
    {"name": "Nicolás Romero", "lat": 19.62, "lon": -99.32},
    {"name": "Mérida", "lat": 20.97, "lon": -89.62},
    {"name": "Tijuana", "lat": 32.51, "lon": -117.04},
]


@dataclass
class Sample:
    location: str
    elapsed_s: float
    annual_kwh: float
    status_code: int


def _post_estimate(base_url: str, lat: float, lon: float) -> tuple[float, dict, int]:
    body = json.dumps({
        "lat": lat,
        "lon": lon,
        "capacity_kw": 5.0,
        "tilt_deg": 20.0,
        "azimuth_deg": 180.0,
    }).encode("utf-8")
    req = urllib.request.Request(
        f"{base_url}/estimate",
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    t0 = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            payload = json.loads(resp.read())
            status = resp.getcode()
    except urllib.error.HTTPError as e:
        payload = {"error": e.read().decode("utf-8", errors="ignore")}
        status = e.code
    elapsed = time.perf_counter() - t0
    return elapsed, payload, status


def percentile(sorted_xs: list[float], p: float) -> float:
    """Percentil simple por rango (no interpolado)."""
    if not sorted_xs:
        return 0.0
    k = max(0, min(len(sorted_xs) - 1, int(round(p * (len(sorted_xs) - 1)))))
    return sorted_xs[k]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default="http://127.0.0.1:8000")
    parser.add_argument(
        "--samples", type=int, default=10,
        help="Número de mediciones por preset (después de 1 warmup).",
    )
    args = parser.parse_args()

    all_samples: list[Sample] = []

    for preset in PRESETS:
        # warmup: descarta primer hit (cache fría PVGIS)
        _post_estimate(args.base_url, preset["lat"], preset["lon"])
        for _ in range(args.samples):
            elapsed, payload, status = _post_estimate(
                args.base_url, preset["lat"], preset["lon"],
            )
            annual = (payload.get("pv") or {}).get("annual_kwh", 0.0)
            all_samples.append(Sample(
                location=preset["name"],
                elapsed_s=elapsed,
                annual_kwh=annual,
                status_code=status,
            ))

    # Estadísticas globales
    times = sorted(s.elapsed_s for s in all_samples)
    successful = [s for s in all_samples if s.status_code == 200]

    report = {
        "base_url": args.base_url,
        "samples_per_preset": args.samples,
        "total_samples": len(all_samples),
        "successful": len(successful),
        "median_s": round(median(times), 3) if times else 0,
        "p50_s": round(percentile(times, 0.50), 3),
        "p95_s": round(percentile(times, 0.95), 3),
        "p99_s": round(percentile(times, 0.99), 3),
        "max_s": round(times[-1], 3) if times else 0,
        "by_preset": {},
        "p95_under_10s_target": False,
    }
    for preset in PRESETS:
        ps = [s for s in all_samples if s.location == preset["name"]]
        if not ps:
            continue
        elapsed = sorted(p.elapsed_s for p in ps)
        report["by_preset"][preset["name"]] = {
            "n": len(ps),
            "p50_s": round(percentile(elapsed, 0.50), 3),
            "p95_s": round(percentile(elapsed, 0.95), 3),
            "annual_kwh_sample": [round(p.annual_kwh, 1) for p in ps[:3]],
        }
    report["p95_under_10s_target"] = report["p95_s"] < 10.0
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
