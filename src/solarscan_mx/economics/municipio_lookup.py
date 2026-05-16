"""Lookup municipio → división tarifaria CFE según Acuerdo CRE A/064/2018.

Fuente: `data/cfe_divisiones_a064_2018.csv`, generado por
`scripts/extract_a064_divisions.py` desde el PDF oficial del Anexo Único.

Cobertura v1: 5 estados piloto (CDMX, México, Yucatán, Sonora, Nuevo León),
verificados textualmente contra Tablas 25, 31, 33, 36, 38, 39, 40 del Acuerdo.

Concepto importante: el A/064 reorganiza el suministro básico en 17
**divisiones tarifarias** geográficas (Baja California, Peninsular, Noroeste,
etc.). Las categorías legacy 1/1A–1F/DAC siguen apareciendo en recibos pero
**el A/064 NO trae el mapeo municipio → 1A–1F**: ese mapeo está en acuerdos
de transición (A/058/2018) que aún no integramos.

Por eso este módulo expone:
  - `lookup_divisions(estado, municipio)` → list[TariffDivision]
    (un municipio puede pertenecer a más de una división — p. ej. las
    alcaldías de CDMX en VM Sur/Centro/Norte)
  - `infer_by_temperature(temp_min_verano_c)` → TariffCategory
    (heurística OFICIAL CFE por temperatura para 1A–1F, separada del lookup
    municipal porque su fuente es distinta y aplicable a cualquier país)
"""

from __future__ import annotations

import csv
import unicodedata
from enum import StrEnum
from functools import lru_cache
from pathlib import Path

from .cfe_tariffs import TariffCategory

_CSV_PATH = (
    Path(__file__).resolve().parents[3] / "data" / "cfe_divisiones_a064_2018.csv"
)

_ALL_MUNICIPIOS_SENTINEL = "<TODOS_LOS_MUNICIPIOS>"


class TariffDivision(StrEnum):
    """17 divisiones tarifarias del Acuerdo CRE A/064/2018, Anexo Único.

    Nombres canónicos según aparecen en las Tablas 24-40 del PDF.
    """

    BAJA_CALIFORNIA = "Baja California"
    BAJA_CALIFORNIA_SUR = "Baja California Sur"
    BAJIO = "Bajío"
    CENTRO_OCCIDENTE = "Centro Occidente"
    CENTRO_ORIENTE = "Centro Oriente"
    CENTRO_SUR = "Centro Sur"
    GOLFO_CENTRO = "Golfo Centro"
    GOLFO_NORTE = "Golfo Norte"
    JALISCO = "Jalisco"
    NOROESTE = "Noroeste"
    NORTE = "Norte"
    ORIENTE = "Oriente"
    PENINSULAR = "Peninsular"
    SURESTE = "Sureste"
    VM_CENTRO = "Valle De México Centro"
    VM_NORTE = "Valle De México Norte"
    VM_SUR = "Valle De México Sur"


def _normalize(s: str) -> str:
    nfkd = unicodedata.normalize("NFKD", s.strip().lower())
    return "".join(c for c in nfkd if not unicodedata.combining(c))


_ESTADO_ALIASES = {
    "cdmx": "ciudad de mexico",
    "df": "ciudad de mexico",
    "distrito federal": "ciudad de mexico",
    "edomex": "estado de mexico",
    "edo mex": "estado de mexico",
    "estado de mexico": "estado de mexico",
    "mexico": "estado de mexico",  # ambiguo: en CSV "Estado de México" canónico
    "nl": "nuevo leon",
}


def _resolve_estado(estado: str) -> str:
    n = _normalize(estado)
    return _ESTADO_ALIASES.get(n, n)


@lru_cache(maxsize=1)
def _load() -> tuple[
    dict[tuple[str, str], list[TariffDivision]],   # municipio explícito
    dict[str, list[TariffDivision]],                # estado con todos_los_municipios
]:
    """Carga el CSV una vez. Devuelve dos índices:

    - by_muni: (estado_norm, muni_norm) → list[divisiones]
    - all_muni_states: estado_norm → list[divisiones que abarcan todo el estado]
    """
    by_muni: dict[tuple[str, str], list[TariffDivision]] = {}
    all_muni_states: dict[str, list[TariffDivision]] = {}
    with _CSV_PATH.open(encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            estado_norm = _normalize(row["estado"])
            division = TariffDivision(row["division"])
            muni = row["municipio"]
            if muni == _ALL_MUNICIPIOS_SENTINEL:
                all_muni_states.setdefault(estado_norm, [])
                if division not in all_muni_states[estado_norm]:
                    all_muni_states[estado_norm].append(division)
            else:
                key = (estado_norm, _normalize(muni))
                by_muni.setdefault(key, [])
                if division not in by_muni[key]:
                    by_muni[key].append(division)
    return by_muni, all_muni_states


def lookup_divisions(estado: str, municipio: str) -> list[TariffDivision]:
    """División(es) tarifaria(s) según A/064/2018 para el municipio dado.

    Devuelve list vacía si no está cubierto en `data/cfe_divisiones_a064_2018.csv`.
    Devuelve lista con >1 elemento si el municipio aparece en varias divisiones
    (típico de alcaldías de CDMX en VM Sur/Centro/Norte simultáneamente).

    Si el estado completo está marcado "Todos los municipios" en el A/064
    (caso Yucatán → Peninsular), devuelve la división correspondiente para
    cualquier municipio del estado.
    """
    by_muni, all_muni = _load()
    est = _resolve_estado(estado)
    explicit = list(by_muni.get((est, _normalize(municipio)), []))
    blanket = list(all_muni.get(est, []))
    # Si el estado tiene cobertura "todos los municipios" en X divisiones, esas
    # divisiones aplican a TODO municipio del estado (incluso si no aparece
    # listado individualmente).
    merged = list(explicit)
    for d in blanket:
        if d not in merged:
            merged.append(d)
    return merged


def has_blanket_coverage(estado: str) -> list[TariffDivision]:
    """Devuelve [] si el estado no tiene 'Todos los municipios' en ninguna
    división, o las divisiones que SÍ lo cubren completo.
    """
    _, all_muni = _load()
    return list(all_muni.get(_resolve_estado(estado), []))


def infer_by_temperature(temp_min_verano_c: float) -> TariffCategory:
    """Heurística OFICIAL CFE: categoría tarifaria 1/1A–1F por temperatura
    mínima media de verano.

    Umbrales según el criterio publicado por CFE para categorías domésticas
    legadas (1/1A–1F):
      - ≥33°C → 1F
      - ≥32°C → 1E
      - ≥31°C → 1D
      - ≥30°C → 1C
      - ≥28°C → 1B
      - ≥25°C → 1A
      - <25°C → 1 (templado)

    Args:
        temp_min_verano_c: temperatura mínima media de verano en °C.
            Fuente recomendada: SMN/CONAGUA normales climatológicas.
    """
    if temp_min_verano_c >= 33:
        return TariffCategory.T1F
    if temp_min_verano_c >= 32:
        return TariffCategory.T1E
    if temp_min_verano_c >= 31:
        return TariffCategory.T1D
    if temp_min_verano_c >= 30:
        return TariffCategory.T1C
    if temp_min_verano_c >= 28:
        return TariffCategory.T1B
    if temp_min_verano_c >= 25:
        return TariffCategory.T1A
    return TariffCategory.T1


def coverage_summary() -> dict[str, int]:
    """Cuántos municipios listados y/o cubiertos por all-flag por estado."""
    by_muni, all_muni = _load()
    counts: dict[str, int] = {}
    for (estado, _muni) in by_muni:
        counts[estado] = counts.get(estado, 0) + 1
    for estado in all_muni:
        counts.setdefault(estado, 0)
    return counts
