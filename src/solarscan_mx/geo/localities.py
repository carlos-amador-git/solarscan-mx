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


def _find_data_file(name: str) -> Path:
    """Localiza un archivo de datos en distintos layouts de instalación.

    - Desarrollo: `parents[3] / data/` resuelve a la raíz del repo.
    - Docker producción: `pip install .` pone el paquete en site-packages
      y `__file__` queda lejos del data/. Fallback a /app/data y a
      `SOLARSCAN_DATA_DIR` env var.
    """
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


_CSV_PATH = _find_data_file("inegi_municipios_2024.csv")
_LOCALIDADES_CSV = _find_data_file("localidades_inegi_2024.csv")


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


@dataclass(frozen=True)
class Locality:
    """Una localidad INEGI con lat/lon EXACTO (no centroide municipal).

    Permite ubicar al usuario en su localidad concreta y acercar el mapa al
    techo. Comparte la forma de `Municipality` (state_key, mun_key, lat, lon,
    full_name, centroid_source) para reutilizar el wiring de `search`.
    """

    inegi_state_key: str
    state_name: str
    inegi_mun_key: str  # 3 dígitos
    mun_name: str
    loc_key: str  # 4 dígitos
    loc_name: str
    lat: float
    lon: float
    pop: int
    centroid_source: str = "locality"

    @property
    def full_name(self) -> str:
        """'Coyoacán, Coyoacán, Ciudad de México' (localidad, municipio, estado).

        Omite partes vacías: si el municipio es la propia localidad o falta el
        nombre, no duplica ni deja ', ,' colgando.
        """
        parts = [self.loc_name]
        if self.mun_name and self.mun_name != self.loc_name:
            parts.append(self.mun_name)
        if self.state_name:
            parts.append(self.state_name)
        return ", ".join(parts)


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
def _name_lookup() -> dict[str, tuple[str, str]]:
    """mun_key(5díg) -> (state_name, mun_name) y state_key+'000' -> (state_name, '').

    Para construir el full_name de las localidades sin re-derivar nombres.
    """
    out: dict[str, tuple[str, str]] = {}
    for m in _load():
        key = m.inegi_state_key + m.inegi_mun_key  # "09" + "003" = "09003"
        out[key] = (m.state_name, m.mun_name)
    return out


@lru_cache(maxsize=1)
def _load_localities() -> list[Locality]:
    """Carga las ~296k localidades del CSV. Cacheado: una lectura por proceso.

    Si el CSV no existe (despliegue sin el archivo), devuelve lista vacía y la
    búsqueda cae a solo municipios — sin romper.
    """
    if not _LOCALIDADES_CSV.is_file():
        return []
    names = _name_lookup()
    # Fallback de nombre de estado por clave (siempre disponible): cuando el
    # mun_key de la localidad no está en el CSV de municipios (que solo trae
    # los ~2148 con centroide), al menos resolvemos el estado.
    state_names = {s.inegi_key: s.name for s in list_states()}
    out: list[Locality] = []
    with open(_LOCALIDADES_CSV, encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for r in reader:
            mun5 = r["mun_key"]
            state_name, mun_name = names.get(mun5, ("", ""))
            if not state_name:
                state_name = state_names.get(r["state_key"], "")
            out.append(
                Locality(
                    inegi_state_key=r["state_key"],
                    state_name=state_name,
                    inegi_mun_key=mun5[2:],
                    mun_name=mun_name,
                    loc_key=r["loc_key"],
                    loc_name=r["loc_name"],
                    lat=float(r["lat"]),
                    lon=float(r["lon"]),
                    pop=int(r["pop"]),
                )
            )
    return out


@lru_cache(maxsize=1)
def _localities_index() -> list[tuple[str, Locality]]:
    """(loc_name normalizado, Locality) precomputado UNA vez.

    Sin esto, `search` normalizaría las 296k localidades en CADA request
    (~14s para queries comunes). Precomputar el normalizado baja eso a ms.
    """
    return [(_normalize(loc.loc_name), loc) for loc in _load_localities()]


@lru_cache(maxsize=1)
def _municipios_index() -> list[tuple[str, bool, Municipality]]:
    """(nombre normalizado, es_estado, Municipality) precomputado una vez."""
    out: list[tuple[str, bool, Municipality]] = []
    for m in _load():
        is_state_row = m.inegi_mun_key == "000"
        name_norm = _normalize(m.state_name if is_state_row else m.mun_name)
        out.append((name_norm, is_state_row, m))
    return out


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


# Scoring unificado portado de agrorentable-geosuite
# (frontend/src/services/localidadMatcher.ts): exact > starts-with > contains,
# con la población como desempate (las localidades/municipios grandes primero).
# Bandas separadas para que ningún tipo entierre a otro por población.
_SCORE_EXACT = 3000
_SCORE_PREFIX = 2000
_SCORE_CONTAINS = 1000


def _match_score(name_norm: str, q: str) -> int:
    """-1 si no matchea; si no, banda (exact/prefix/contains)."""
    if name_norm == q:
        return _SCORE_EXACT
    if name_norm.startswith(q):
        return _SCORE_PREFIX
    if q in name_norm:
        return _SCORE_CONTAINS
    return -1


def search(query: str, limit: int = 15) -> list[Municipality | Locality]:
    """Búsqueda por nombre de estado, municipio o localidad.

    Portado del matcher de agrorentable: escanea SIEMPRE municipios Y
    localidades (no corta localidades cuando los municipios llenan el cupo) y
    rankea con un score unificado: exact > prefix > contains, desempatando por
    población. Municipios reciben un pequeño bonus a igual banda (quien escribe
    "Mérida" suele querer el municipio), pero las localidades nunca se omiten.

    `limit` default 15 (igual que agro), antes 10.
    """
    q = _normalize(query)
    if not q or len(q) < 2:
        return []

    scored: list[tuple[int, int, str, Municipality | Locality]] = []

    # 1. Alias popular (Cancún → Benito Juárez QR, etc): el municipio destino
    #    no contiene el texto buscado, así que lo inyectamos con score máximo
    #    para que aparezca arriba aunque exista una localidad homónima.
    alias_target: tuple[str, str] | None = POPULAR_ALIASES.get(q)

    # 2. Municipios + estados (índice precomputado, ~2148 filas).
    for name_norm, _is_state, m in _municipios_index():
        is_alias = bool(
            alias_target
            and m.inegi_state_key == alias_target[0]
            and m.mun_name == alias_target[1]
        )
        score = _match_score(name_norm, q)
        if score < 0 and not is_alias:
            continue
        if is_alias:
            score = _SCORE_EXACT + 10_000  # alias gana a todo
        # Bonus municipio sobre localidad a igual banda; penaliza centroide pobre.
        bonus = 100 - _centroid_priority(m) * 10
        scored.append((score + bonus, 0, m.full_name, m))

    # 3. Localidades (índice precomputado de 296k) — SIEMPRE escaneadas,
    #    desempate por población. Sin precompute esto tardaba ~14s/request.
    for loc_norm, loc in _localities_index():
        score = _match_score(loc_norm, q)
        if score < 0:
            continue
        scored.append((score, loc.pop, loc.full_name, loc))

    # Orden: score desc, luego población desc, luego alfabético.
    scored.sort(key=lambda t: (-t[0], -t[1], t[2]))
    return [item for _, _, _, item in scored[:limit]]
