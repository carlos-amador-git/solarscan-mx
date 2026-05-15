"""Genera data/cfe_divisiones_a064_2018.csv desde el PDF oficial del A/064.

Lee `data/sources/acuerdo_cre_a064_2018.pdf` (gitignored — debe descargarse de
DOF aparte), lo extrae con `pdftotext -layout`, parsea las Tablas 25, 31, 33,
36, 38, 39 y 40 (las que cubren los 5 estados piloto) y produce el CSV de
municipio → división tarifaria.

Estrategia: para cada (estado, división) tenemos un rango EXACTO de líneas
del .txt verificado manualmente. Cualquier ampliación de cobertura debe
agregar un bloque con su rango verificado.

Uso:
    pdftotext -layout data/sources/acuerdo_cre_a064_2018.pdf /tmp/a064.txt
    python scripts/extract_a064_divisions.py /tmp/a064.txt
"""
from __future__ import annotations

import csv
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
OUTPUT_CSV = REPO_ROOT / "data" / "cfe_divisiones_a064_2018.csv"


BLOQUES: list[dict] = [
    {
        "estado": "Sonora",
        "division": "Baja California Sur",
        "lines_1idx": [1774, 1776],
        "raw_filter": None,
        "fuente": "Acuerdo CRE A/064/2018, Tabla 25, p.43",
    },
    {
        "estado": "Nuevo León",
        "division": "Golfo Norte",
        "lines_1idx": list(range(2015, 2026)),
        "raw_filter": r"\bNuevo León\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 31, p.46",
    },
    {
        "estado": "Sonora",
        "division": "Noroeste",
        "lines_1idx": list(range(2075, 2088)),
        "raw_filter": r"\bSonora\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 33, p.47",
    },
    {
        "estado": "Yucatán",
        "division": "Peninsular",
        "lines_1idx": [2181],
        "raw_filter": r"\bYucatán\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 36, p.49",
        "all_flag": True,
    },
    {
        "estado": "Ciudad de México",
        "division": "Valle De México Sur",
        "lines_1idx": [2420, 2422],
        "raw_filter": r"\bCiudad de México\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 38, p.52",
    },
    {
        "estado": "Estado de México",
        "division": "Valle De México Sur",
        "lines_1idx": list(range(2423, 2430)),
        "raw_filter": r"\bEstado de México\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 38, p.52",
    },
    {
        "estado": "Ciudad de México",
        "division": "Valle De México Centro",
        "lines_1idx": list(range(2437, 2440)),
        "raw_filter": r"\bCiudad de México\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 39, p.53",
    },
    {
        "estado": "Estado de México",
        "division": "Valle De México Centro",
        "lines_1idx": list(range(2440, 2443)),
        "raw_filter": r"\bEstado de México\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 39, p.53",
    },
    {
        "estado": "Ciudad de México",
        "division": "Valle De México Norte",
        "lines_1idx": [2446],
        "raw_filter": r"\bCiudad de México\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 40, p.53",
    },
    {
        "estado": "Estado de México",
        "division": "Valle De México Norte",
        "lines_1idx": list(range(2447, 2456)),
        "raw_filter": r"\bEstado de México\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 40, p.53",
    },
]

# Correcciones de transcripción documentadas (errores OCR de pdftotext).
# Cada una conserva fuente y motivo. Una entrada nueva debe documentarse aquí.
OCR_FIXES = {
    # Sonora — el PDF dice "Útil" pero el municipio oficial INEGI es "Átil".
    # Acuerdo CRE A/064/2018 Tabla 33 p.47 línea 2075: "Aconchi, Agua Prieta,
    # Alamos, Altar, Arivechi, Arizpe, Útil, Bacadéhuachi". Error de OCR: la
    # tilde y acento agudo de "Á" se interpretó como "Ú".
    "Útil": "Átil",
}


def parse_block_text(text: str, raw_filter: str | None) -> list[str]:
    if raw_filter:
        text = re.sub(raw_filter, "", text)
    text = text.replace("\n", " ").strip().rstrip(".")
    text = re.sub(r"\s+", " ", text)
    parts = re.split(r"\s*,\s*", text)
    if parts:
        last = parts[-1]
        m = re.split(r"\s+(?:y|e)\s+", last, maxsplit=1)
        if len(m) == 2:
            parts[-1] = m[0].strip()
            parts.append(m[1].strip())
    munis: list[str] = []
    for p in parts:
        p = p.strip().rstrip(".")
        if not p:
            continue
        if p.lower() == "todos los municipios":
            continue
        munis.append(p)
    return munis


def main(txt_path: str) -> None:
    # split('\n') no splitlines() — ver comentario en BLOQUES sobre form-feeds.
    lines = Path(txt_path).read_text(encoding="utf-8").split("\n")

    rows: list[dict] = []
    seen: set[tuple[str, str, str]] = set()

    for b in BLOQUES:
        text = "\n".join(lines[ln - 1] for ln in b["lines_1idx"])
        if b.get("all_flag"):
            key = (b["estado"], "<TODOS_LOS_MUNICIPIOS>", b["division"])
            if key not in seen:
                seen.add(key)
                rows.append({
                    "estado": b["estado"],
                    "municipio": "<TODOS_LOS_MUNICIPIOS>",
                    "division": b["division"],
                    "fuente": b["fuente"],
                })
            continue
        munis = parse_block_text(text, b["raw_filter"])
        munis_fixed = [OCR_FIXES.get(m, m) for m in munis]
        local_seen: set[str] = set()
        for m in munis_fixed:
            k = m.lower()
            if k in local_seen:
                continue
            local_seen.add(k)
            key = (b["estado"], k, b["division"])
            if key in seen:
                continue
            seen.add(key)
            rows.append({
                "estado": b["estado"],
                "municipio": m,
                "division": b["division"],
                "fuente": b["fuente"],
            })

    OUTPUT_CSV.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT_CSV.open("w", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["estado", "municipio", "division", "fuente"])
        w.writeheader()
        for r in rows:
            w.writerow(r)
    print(f"escrito: {OUTPUT_CSV}  ({len(rows)} filas)")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("uso: python extract_a064_divisions.py /tmp/anexo_a064.txt", file=sys.stderr)
        sys.exit(2)
    main(sys.argv[1])
