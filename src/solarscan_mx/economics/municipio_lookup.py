"""Lookup de categoría tarifaria CFE por municipio para 5 estados piloto.

Complementa `climate_zones.py` (legacy in-memory) cargando desde CSV oficial
con trazabilidad de fuente. Para municipios no presentes en el CSV, expone
heurística de temperatura mínima media de verano (criterio oficial CFE).

Cobertura v1: CDMX, México, Yucatán, Sonora, Nuevo León.
Fuente CSV: `data/cfe_zona_tarifaria_municipios_v1.csv`.
"""

from __future__ import annotations

import csv
import unicodedata
from functools import lru_cache
from pathlib import Path

from .cfe_tariffs import TariffCategory

_CSV_PATH = (
    Path(__file__).resolve().parents[3] / "data" / "cfe_zona_tarifaria_municipios_v1.csv"
)


def _normalize(s: str) -> str:
    """lower + strip + sin acentos para comparación robusta."""
    nfkd = unicodedata.normalize("NFKD", s.strip().lower())
    return "".join(c for c in nfkd if not unicodedata.combining(c))


@lru_cache(maxsize=1)
def _load_table(csv_path: Path = _CSV_PATH) -> dict[tuple[str, str], TariffCategory]:
    """Carga el CSV una vez y devuelve dict normalizado.

    Returns:
        dict[(estado_norm, municipio_norm) -> TariffCategory]
    """
    table: dict[tuple[str, str], TariffCategory] = {}
    with open(csv_path, encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            key = (_normalize(row["estado"]), _normalize(row["municipio"]))
            table[key] = TariffCategory(row["categoria"])
    return table


def lookup_municipio(estado: str, municipio: str) -> TariffCategory | None:
    """Categoría tarifaria por estado + municipio.

    Args:
        estado: nombre del estado (acepta variantes: "CDMX", "Ciudad de México",
                con/sin acentos, mayúsculas/minúsculas).
        municipio: nombre del municipio (idem).

    Returns:
        TariffCategory si está en el CSV, None si no.
    """
    estado_norm = _normalize(estado)
    # Aliases comunes
    if estado_norm in {"cdmx", "df", "distrito federal"}:
        estado_norm = "ciudad de mexico"
    if estado_norm in {"edomex", "edo mex", "estado de mexico"}:
        estado_norm = "mexico"
    if estado_norm in {"nl"}:
        estado_norm = "nuevo leon"

    return _load_table().get((estado_norm, _normalize(municipio)))


def infer_by_temperature(temp_min_verano_c: float) -> TariffCategory:
    """Heurística oficial CFE: categoría por temperatura mínima media en verano.

    Umbrales (Acuerdo CRE A/064/2018, Anexo Único):
      - ≥33°C → 1F
      - ≥32°C → 1E
      - ≥31°C → 1D
      - ≥30°C → 1C
      - ≥28°C → 1B
      - ≥25°C → 1A
      - <25°C → 1 (templado)

    Args:
        temp_min_verano_c: temperatura mínima media de verano en °C
                           (fuente recomendada: SMN/CONAGUA normales climatológicas).

    Returns:
        TariffCategory correspondiente al umbral más alto cumplido.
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
    """Para diagnóstico: cuántos municipios por estado en el CSV."""
    table = _load_table()
    counts: dict[str, int] = {}
    for (estado_norm, _municipio_norm) in table:
        counts[estado_norm] = counts.get(estado_norm, 0) + 1
    return counts
