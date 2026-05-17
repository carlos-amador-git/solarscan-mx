"""Sprint G2 — búsqueda de localidades INEGI 2024.

Carga `data/inegi_municipios_2024.csv` en memoria (≤144 KB) y expone:
  - `list_states()` — 32 entidades federativas.
  - `list_municipalities(state_key)` — municipios de un estado.
  - `search(query, limit=10)` — fuzzy text search por nombre.

Búsqueda: normalización Unicode NFD (sin acentos, lowercase) +
substring + ranking por (1) prefix match en municipio, (2) substring en
municipio, (3) match en estado. Suficiente para ~2k filas; sin
dependencia de `rapidfuzz`.

Centroides: 42 municipios populosos con centroide específico; el resto
hereda el centroide del estado. Documentado en
`scripts/build_inegi_municipios_2024.py`.
"""

from __future__ import annotations

import csv
import os
import unicodedata
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path


def _find_csv() -> Path:
    """Localiza el CSV en distintos layouts de instalación.

    - Desarrollo: `parents[3] / data/` resuelve a la raíz del repo.
    - Docker producción: `pip install .` pone el paquete en site-packages
      y `__file__` queda lejos del data/. Fallback a /app/data y a
      `SOLARSCAN_DATA_DIR` env var.
    """
    name = "inegi_municipios_2024.csv"
    candidates: list[Path] = [
        Path(__file__).resolve().parents[3] / "data" / name,
        Path("/app/data") / name,
        Path.cwd() / "data" / name,
    ]
    env_dir = os.environ.get("SOLARSCAN_DATA_DIR")
    if env_dir:
        candidates.insert(0, Path(env_dir) / name)
    for c in candidates:
        if c.is_file():
            return c
    # Si nada existe, devolvemos el primero — fallará en open() con mensaje claro.
    return candidates[0]


_CSV_PATH = _find_csv()


@dataclass(frozen=True)
class Municipality:
    """Una fila del catálogo INEGI."""

    inegi_state_key: str  # "01"-"32"
    state_name: str
    inegi_mun_key: str  # "000" = estado completo, "001"+ = municipio
    mun_name: str
    lat: float
    lon: float
    centroid_source: str  # "municipal" | "state_fallback" | "state"

    @property
    def full_name(self) -> str:
        """Display name: 'Iztapalapa, Ciudad de México'."""
        if self.inegi_mun_key == "000":
            return self.state_name
        return f"{self.mun_name}, {self.state_name}"


@dataclass(frozen=True)
class State:
    """Una entidad federativa."""

    inegi_key: str
    name: str
    lat: float
    lon: float


def _normalize(s: str) -> str:
    """Lowercase + sin acentos para búsqueda case/accent-insensitive."""
    decomposed = unicodedata.normalize("NFD", s)
    return "".join(c for c in decomposed if not unicodedata.combining(c)).lower().strip()


@lru_cache(maxsize=1)
def _load() -> list[Municipality]:
    """Carga el CSV completo. Cacheado: una sola lectura por proceso."""
    rows: list[Municipality] = []
    with open(_CSV_PATH, encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for r in reader:
            rows.append(
                Municipality(
                    inegi_state_key=r["inegi_state_key"],
                    state_name=r["state_name"],
                    inegi_mun_key=r["inegi_mun_key"],
                    mun_name=r["mun_name"],
                    lat=float(r["lat"]),
                    lon=float(r["lon"]),
                    centroid_source=r["centroid_source"],
                )
            )
    return rows


@lru_cache(maxsize=1)
def list_states() -> list[State]:
    """Devuelve las 32 entidades federativas con su centroide capital."""
    out: list[State] = []
    for m in _load():
        if m.inegi_mun_key == "000":
            out.append(
                State(
                    inegi_key=m.inegi_state_key,
                    name=m.state_name,
                    lat=m.lat,
                    lon=m.lon,
                )
            )
    return out


def list_municipalities(state_key: str) -> list[Municipality]:
    """Devuelve los municipios de un estado (excluye el 'estado completo')."""
    return [
        m for m in _load()
        if m.inegi_state_key == state_key and m.inegi_mun_key != "000"
    ]


# Aliases populares — Sprint H6. INEGI nombra "Benito Juárez" al municipio
# de Cancún. El usuario busca "Cancún", no "Benito Juárez". Mapeamos:
#   alias (texto que escribe el usuario) -> (state_key, mun_name oficial INEGI)
POPULAR_ALIASES: dict[str, tuple[str, str]] = {
    "cancun": ("23", "Benito Juárez"),
    "playa del carmen": ("23", "Solidaridad"),
    "ciudad obregon": ("26", "Cajeme"),
    "obregon": ("26", "Cajeme"),
    "ciudad juarez": ("08", "Juárez"),
    "ciudad del carmen": ("04", "Carmen"),
    "los mochis": ("25", "Ahome"),
    "villahermosa": ("27", "Centro"),
    "san cristobal": ("07", "San Cristóbal de las Casas"),
}


def _centroid_priority(m: Municipality) -> int:
    """Rank: municipal (preciso) > state (centro estatal) > state_fallback (peor)."""
    return {"municipal": 0, "state": 1, "state_fallback": 2}.get(m.centroid_source, 3)


def search(query: str, limit: int = 10) -> list[Municipality]:
    """Búsqueda fuzzy por nombre de municipio o estado.

    Ranking (mayor a menor relevancia):
      1. Alias popular exacto (Cancún → Benito Juárez QR, etc).
      2. Prefix match en municipio, ordenado por calidad de centroide
         (municipal > state > state_fallback).
      3. Substring match en municipio (mismo orden).
      4. Substring match en estado (sólo state-level rows).
    """
    q = _normalize(query)
    if not q or len(q) < 2:
        return []

    rows = _load()
    alias_hits: list[Municipality] = []
    prefix_hits: list[Municipality] = []
    substring_hits: list[Municipality] = []
    state_hits: list[Municipality] = []

    # 1. Alias exacto: si la query matches un alias, devolver ese municipio primero.
    if q in POPULAR_ALIASES:
        sk, target_name = POPULAR_ALIASES[q]
        for m in rows:
            if m.inegi_state_key == sk and m.mun_name == target_name:
                alias_hits.append(m)
                break

    for m in rows:
        mun_n = _normalize(m.mun_name)
        state_n = _normalize(m.state_name)
        # Skip si ya está en alias_hits
        if alias_hits and m == alias_hits[0]:
            continue
        if mun_n.startswith(q):
            prefix_hits.append(m)
        elif q in mun_n:
            substring_hits.append(m)
        elif q in state_n and m.inegi_mun_key == "000":
            state_hits.append(m)

    # Ranking: dentro de prefix/substring, ordenar por calidad de centroide
    # y luego alfabético.
    prefix_hits.sort(key=lambda m: (_centroid_priority(m), m.mun_name))
    substring_hits.sort(key=lambda m: (_centroid_priority(m), m.mun_name))
    state_hits.sort(key=lambda m: m.state_name)

    result = alias_hits + prefix_hits + substring_hits + state_hits
    return result[:limit]
