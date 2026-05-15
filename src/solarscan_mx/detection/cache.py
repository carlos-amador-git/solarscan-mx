"""Cache local de resultados Overpass para mitigar rate-limit OSM.

Bbox se normaliza redondeando coordenadas a 4 decimales (≈11 m precisión)
para evitar fragmentación de cache por jitter de coordenadas (Gemini gap a).

TTL default 7 días. Cache se almacena como JSON plano en `~/.cache/solarscan-mx/`
para portabilidad y debugging directo.
"""

from __future__ import annotations

import json
import time
from pathlib import Path

CACHE_DIR_DEFAULT = Path.home() / ".cache" / "solarscan-mx" / "overpass"
TTL_SECONDS = 7 * 24 * 3600
DECIMALS = 4  # 4 decimales ≈ 11 m. Suficiente para techos.


def normalize_bbox_key(
    west: float, south: float, east: float, north: float, decimals: int = DECIMALS
) -> str:
    """Bbox → cache key estable. Redondea a `decimals` decimales."""
    return (
        f"{round(west, decimals)}_{round(south, decimals)}_"
        f"{round(east, decimals)}_{round(north, decimals)}"
    )


def get_cache_path(
    west: float,
    south: float,
    east: float,
    north: float,
    base: Path | None = None,
) -> Path:
    base_dir = base if base is not None else CACHE_DIR_DEFAULT
    return base_dir / f"bbox_{normalize_bbox_key(west, south, east, north)}.json"


def read_cache(path: Path, ttl_seconds: int = TTL_SECONDS) -> dict | None:
    """Lee cache si existe y no expiró. None si no hay hit."""
    if not path.is_file():
        return None
    age = time.time() - path.stat().st_mtime
    if age > ttl_seconds:
        return None
    try:
        with path.open() as f:
            return json.load(f)
    except (json.JSONDecodeError, OSError):
        return None


def write_cache(path: Path, payload: dict) -> bool:
    """Escribe cache. Retorna True si se escribió, False si falló (no critical)."""
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("w") as f:
            json.dump(payload, f)
        return True
    except OSError:
        return False
