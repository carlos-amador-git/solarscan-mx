"""Construye `data/localidades_inegi_2024.csv` desde los 32 JSON por estado.

Fuente: `data/geo-localidades/localidades-NN.json` (portados de
agrorentable-geosuite, datos INEGI). Esquema de entrada:

    { "<mun_key 5díg>": [ ["<loc_key 4díg>", "<nombre>", lat, lon, poblacion], ... ] }

donde mun_key = state_key(2) + mun(3). Salida CSV compacto, una fila por
localidad, ordenado, para que `geo/localities.py` lo cargue rápido sin parsear
14 MB de JSON en cada arranque.

Procedencia de los JSON crudos (no versionados, ver .gitignore):
    Repo `agrorentable-geosuite`, `frontend/public/data/geo-localidades/
    localidades-NN.json` (origin/main). Datos INEGI (Catálogo de localidades).
    Para regenerarlos:
        cd /Users/Marx/Projects/agrorentable-geosuite
        for n in $(seq -w 1 32); do
          git show "origin/main:frontend/public/data/geo-localidades/localidades-${n}.json" \
            > /Users/Marx/Projects/solarscan-mx/data/geo-localidades/localidades-${n}.json
        done

Uso:
    .venv/bin/python scripts/build_localidades_2024.py

NO inventa datos: si un JSON falta o una fila no tiene lat/lon válidos en
México, se omite y se reporta. Regla de integridad de datos del proyecto.
"""

from __future__ import annotations

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = ROOT / "data" / "geo-localidades"
OUT = ROOT / "data" / "localidades_inegi_2024.csv"

# Límites México continental (alineado con detection/bbox.py y validation.ts).
LAT_MIN, LAT_MAX = 14.5, 32.7
LON_MIN, LON_MAX = -118.4, -86.7


def _in_mexico(lat: float, lon: float) -> bool:
    return LAT_MIN <= lat <= LAT_MAX and LON_MIN <= lon <= LON_MAX


def main() -> None:
    rows: list[tuple[str, str, str, str, float, float, int]] = []
    skipped = 0
    files = sorted(SRC_DIR.glob("localidades-*.json"))
    if not files:
        raise SystemExit(f"No hay JSON en {SRC_DIR} — corre el copy primero.")

    for fp in files:
        data = json.loads(fp.read_text(encoding="utf-8"))
        for mun_key, locs in data.items():
            if len(mun_key) != 5:
                skipped += 1
                continue
            state_key = mun_key[:2]
            for loc in locs:
                try:
                    loc_key, name, lat, lon, pop = loc
                    lat = float(lat)
                    lon = float(lon)
                    pop = int(pop)
                except (ValueError, TypeError):
                    skipped += 1
                    continue
                if not name or not _in_mexico(lat, lon):
                    skipped += 1
                    continue
                rows.append(
                    (state_key, mun_key, str(loc_key), name, lat, lon, pop)
                )

    # Orden estable: estado, municipio, localidad.
    rows.sort(key=lambda r: (r[0], r[1], r[2]))

    with open(OUT, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(
            ["state_key", "mun_key", "loc_key", "loc_name", "lat", "lon", "pop"]
        )
        w.writerows(rows)

    print(f"OK: {len(rows)} localidades -> {OUT.relative_to(ROOT)}")
    print(f"omitidas (sin lat/lon válido / fuera de MX): {skipped}")
    size_mb = OUT.stat().st_size / 1_000_000
    print(f"tamaño CSV: {size_mb:.1f} MB")


if __name__ == "__main__":
    main()
