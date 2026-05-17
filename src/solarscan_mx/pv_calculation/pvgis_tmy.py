"""TMY (Typical Meteorological Year) desde PVGIS con cache local.

Usa `pvlib.iotools.get_pvgis_tmy` (NREL/JRC). Resultado cached en disco
para evitar pegarle a PVGIS en cada simulación.
"""

from __future__ import annotations

import hashlib
import os
from pathlib import Path
from typing import TYPE_CHECKING

from .upstream_resilience import upstream_retry

if TYPE_CHECKING:
    import pandas as pd

# Cache dir configurable; default ~/.cache/solarscan-mx/pvgis
DEFAULT_CACHE_DIR = Path(
    os.environ.get("SOLARSCAN_CACHE_DIR", Path.home() / ".cache" / "solarscan-mx")
) / "pvgis"


def _cache_key(lat: float, lon: float) -> str:
    """Llave estable por coordenada redondeada a 4 decimales (~11 m)."""
    raw = f"{round(lat, 4)}_{round(lon, 4)}"
    return hashlib.sha1(raw.encode()).hexdigest()[:16]


def get_tmy(
    lat: float,
    lon: float,
    cache_dir: Path | None = None,
    force_refresh: bool = False,
) -> pd.DataFrame:
    """TMY horario desde PVGIS para un punto (lat, lon).

    Returns:
        DataFrame con columnas estándar PVGIS: ghi, dni, dhi, temp_air, wind_speed,
        índice DatetimeIndex UTC con 8760 filas.
    """
    import pandas as pd
    from pvlib.iotools import get_pvgis_tmy

    cache_dir = cache_dir or DEFAULT_CACHE_DIR
    cache_dir.mkdir(parents=True, exist_ok=True)
    cache_file = cache_dir / f"tmy_{_cache_key(lat, lon)}.parquet"

    if cache_file.exists() and not force_refresh:
        return pd.read_parquet(cache_file)

    @upstream_retry("pvgis_tmy")
    def _fetch():
        # PVGIS API: TMY horario, formato JSON, mapping pvlib (ghi/dni/dhi).
        # `timeout=30` propaga al requests.get interno de pvlib.iotools.
        return get_pvgis_tmy(
            latitude=lat, longitude=lon, map_variables=True, timeout=30
        )

    tmy, _meta = _fetch()
    tmy.to_parquet(cache_file)
    return tmy
