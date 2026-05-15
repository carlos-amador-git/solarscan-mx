"""Carga TariffSchedule desde dataset JSON oficial CFE.

El dataset (`data/cfe_tariffs_YYYY_MES.json`) viene del scraping del portal
app.cfe.mx; este módulo convierte cada categoría + temporada en un
TariffSchedule listo para `calculate_bill_mxn`.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

from .cfe_tariffs import TariffBlock, TariffCategory, TariffSchedule

Season = Literal["summer", "out_of_summer"]

# Subsidio de verano CFE: abril–octubre (7 meses).
# Fuera de verano: noviembre–marzo. Sólo aplica a 1A–1F (T1 y DAC son anuales).
_SUMMER_MONTHS = {4, 5, 6, 7, 8, 9, 10}


def current_season_for_month(month: int) -> Season:
    """¿Qué temporada CFE aplica en el mes dado?

    Args:
        month: 1=enero ... 12=diciembre.

    Returns:
        "summer" si abril–octubre, "out_of_summer" en otro caso.
    """
    if not 1 <= month <= 12:
        raise ValueError(f"month fuera de rango [1, 12]: {month}")
    return "summer" if month in _SUMMER_MONTHS else "out_of_summer"


def _blocks_from_json(blocks_json: list[dict]) -> tuple[TariffBlock, ...]:
    """Convierte la lista 'blocks' del JSON en tuple[TariffBlock, ...]."""
    return tuple(
        TariffBlock(
            upper_kwh=b["upper_kwh_cumulative"],
            price_mxn_per_kwh=b["price_mxn_per_kwh"],
        )
        for b in blocks_json
    )


def load_dataset(path: Path) -> dict:
    """Lee el archivo JSON y lo regresa como dict (sin procesar)."""
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def build_schedule(
    dataset: dict,
    category: TariffCategory,
    season: Season | None = None,
    iva_rate: float = 0.16,
) -> TariffSchedule:
    """Construye TariffSchedule para una categoría y temporada.

    Args:
        dataset: dict del JSON cargado con load_dataset().
        category: 1, 1A–1F, DAC.
        season: "summer" / "out_of_summer". Requerido para 1A–1F.
                Ignorado para Tarifa 1 (anual).
                Para DAC NO usar — usar build_dac_schedule() en su lugar.
        iva_rate: IVA federal MX (default 0.16).

    Raises:
        ValueError si la categoría es DAC (usar build_dac_schedule).
        KeyError si la categoría/temporada no existe en el JSON.
    """
    if category == TariffCategory.DAC:
        raise ValueError(
            "DAC requiere región (no temporada uniforme). "
            "Usa build_dac_schedule(dataset, region)."
        )

    tariff_node = dataset["tariffs"][category.value]

    # Tarifa 1: estructura plana sin temporada
    if category == TariffCategory.T1:
        blocks = _blocks_from_json(tariff_node["blocks"])
    else:
        if season is None:
            raise ValueError(
                f"Categoría {category.value} requiere season ('summer' | 'out_of_summer')"
            )
        blocks = _blocks_from_json(tariff_node[season]["blocks"])

    return TariffSchedule(
        category=category,
        blocks=blocks,
        fixed_charge_mxn=0.0,
        iva_rate=iva_rate,
    )


@dataclass(frozen=True)
class DACPrice:
    """Precio DAC: cargo fijo + precio por kWh por región/temporada."""

    region: str
    fixed_charge_mxn: float
    price_mxn_per_kwh: float
    is_seasonal: bool  # True si BC/BCS (cambia verano/no-verano)


def build_dac_price(dataset: dict, region: str, season: Season) -> DACPrice:
    """Precio DAC para región y temporada específicas.

    Args:
        region: nombre de región CFE — uno de:
                "Baja California", "Baja California Sur", "Central",
                "Noroeste", "Norte y Noreste", "Sur y Peninsular".
        season: temporada (sólo afecta a BC/BCS; otras regiones son anuales).
    """
    dac = dataset["tariffs"]["DAC"]
    fixed = float(dac["fixed_charge_mxn"])

    matches = [r for r in dac["regional_prices"] if r["region"] == region]
    if not matches:
        valid = [r["region"] for r in dac["regional_prices"]]
        raise KeyError(f"Región DAC '{region}' no encontrada. Válidas: {valid}")

    r = matches[0]
    if r.get("single_price_mxn_per_kwh") is not None:
        return DACPrice(
            region=region,
            fixed_charge_mxn=fixed,
            price_mxn_per_kwh=float(r["single_price_mxn_per_kwh"]),
            is_seasonal=False,
        )

    # Estacional (BC, BCS)
    key = "summer_price_mxn_per_kwh" if season == "summer" else "out_of_summer_price_mxn_per_kwh"
    price = r.get(key)
    if price is None:
        raise ValueError(f"Precio DAC {region}/{season} es null en el dataset")

    return DACPrice(
        region=region,
        fixed_charge_mxn=fixed,
        price_mxn_per_kwh=float(price),
        is_seasonal=True,
    )
