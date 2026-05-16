"""Cálculo de factura y ahorros anuales con tarifas CFE oficiales.

Maneja:
- Categorías 1, 1A–1F: bloques escalonados con/sin verano.
- Categoría DAC: cargo fijo + cargo por kWh por región.
- Prorrateo verano (7 meses abr–oct) vs fuera de verano (5 meses nov–mar).
"""

from __future__ import annotations

from .cfe_tariffs import (
    TariffBlock,
    TariffCategory,
    TariffSchedule,
    calculate_bill_mxn,
)
from .tariff_loader import (
    DACPrice,  # noqa: F401 — exportado para tipos
    build_dac_price,
    build_schedule,
)

SUMMER_MONTHS = 7
OUT_OF_SUMMER_MONTHS = 5


def _dac_to_schedule(price: DACPrice, iva_rate: float = 0.16) -> TariffSchedule:
    """Convierte DACPrice plano a TariffSchedule de un solo bloque + cargo fijo."""
    return TariffSchedule(
        category=TariffCategory.DAC,
        blocks=(
            TariffBlock(upper_kwh=None, price_mxn_per_kwh=price.price_mxn_per_kwh),
        ),
        fixed_charge_mxn=price.fixed_charge_mxn,
        iva_rate=iva_rate,
    )


def annual_bill_mxn(
    annual_consumption_kwh: float,
    dataset: dict,
    category: TariffCategory,
    dac_region: str | None = None,
    iva_rate: float = 0.16,
) -> float:
    """Factura anual MXN.

    Para 1A–1F: prorratea verano (7/12 del consumo) y fuera de verano (5/12).
    Asume consumo uniforme mensual; refinable con curva real cuando exista
    integración OXXO/CFEcontigo.

    Para DAC: aplica cargo fijo 12 veces/año + precio por kWh.
    """
    if annual_consumption_kwh < 0:
        raise ValueError("annual_consumption_kwh debe ser ≥ 0")

    if category == TariffCategory.DAC:
        if not dac_region:
            raise ValueError("DAC requiere dac_region")
        # Para regiones estacionales (BC/BCS), prorratear verano vs no-verano
        summer_price = build_dac_price(dataset, dac_region, "summer")
        winter_price = build_dac_price(dataset, dac_region, "out_of_summer")
        summer_kwh = annual_consumption_kwh * SUMMER_MONTHS / 12
        winter_kwh = annual_consumption_kwh * OUT_OF_SUMMER_MONTHS / 12

        # Cargo fijo se cobra los 12 meses
        annual_fixed = summer_price.fixed_charge_mxn * 12
        variable = (
            summer_kwh * summer_price.price_mxn_per_kwh
            + winter_kwh * winter_price.price_mxn_per_kwh
        )
        return (annual_fixed + variable) * (1 + iva_rate)

    if category == TariffCategory.T1:
        schedule = build_schedule(dataset, category, iva_rate=iva_rate)
        return calculate_bill_mxn(annual_consumption_kwh, schedule)

    # 1A–1F: prorrateo verano/no-verano sobre consumo anual
    summer_schedule = build_schedule(dataset, category, season="summer", iva_rate=iva_rate)
    winter_schedule = build_schedule(
        dataset, category, season="out_of_summer", iva_rate=iva_rate
    )
    summer_kwh = annual_consumption_kwh * SUMMER_MONTHS / 12
    winter_kwh = annual_consumption_kwh * OUT_OF_SUMMER_MONTHS / 12
    return (
        calculate_bill_mxn(summer_kwh, summer_schedule)
        + calculate_bill_mxn(winter_kwh, winter_schedule)
    )


def annual_savings_with_pv_mxn(
    annual_consumption_kwh: float,
    annual_pv_kwh: float,
    dataset: dict,
    category: TariffCategory,
    dac_region: str | None = None,
    iva_rate: float = 0.16,
) -> tuple[float, float, float]:
    """Calcula (ahorro_anual, factura_sin_pv, factura_con_pv) en MXN.

    Modelo de neteo simple anual: PV resta directamente al consumo. Net
    metering CFE real es por periodo y con caps; refinaremos cuando integremos
    facturación CFE.
    """
    bill_without = annual_bill_mxn(
        annual_consumption_kwh, dataset, category, dac_region, iva_rate
    )
    net = max(0.0, annual_consumption_kwh - annual_pv_kwh)
    bill_with = annual_bill_mxn(net, dataset, category, dac_region, iva_rate)
    return bill_without - bill_with, bill_without, bill_with


def annual_savings_with_observed_rate(
    annual_consumption_kwh: float,
    annual_pv_kwh: float,
    observed_mxn_per_kwh: float,
) -> tuple[float, float, float]:
    """Variante con tarifa observada del recibo del usuario (BLOCKER 5 Camino D).

    Usa el MXN/kWh efectivo que CFE le cobró al usuario (derivado vía
    `CFEReceiptExtraction.derive_observed_mxn_per_kwh()`) como tarifa
    plana. Bypassea el dataset estático de bloques escalonados y todo
    el modelado verano/no-verano/DAC region.

    Trade-off documentado:
    - **Ventaja:** refleja la realidad de lo que pagó el usuario, sin
      depender de un dataset CFE que se desactualiza mensualmente.
    - **Limitación:** no modela la NO-linealidad del DAC threshold (si
      el PV mueve al usuario de DAC a no-DAC, este modelo no captura el
      salto). Para esos casos usar la versión con dataset+category.
    """
    if observed_mxn_per_kwh <= 0:
        raise ValueError(f"observed_mxn_per_kwh debe ser >0, recibí {observed_mxn_per_kwh}")
    if annual_consumption_kwh < 0:
        raise ValueError("annual_consumption_kwh debe ser ≥0")
    bill_without = annual_consumption_kwh * observed_mxn_per_kwh
    net = max(0.0, annual_consumption_kwh - annual_pv_kwh)
    bill_with = net * observed_mxn_per_kwh
    return bill_without - bill_with, bill_without, bill_with


# Para uso interno: cargar dataset una sola vez
_DATASET_CACHE: dict | None = None


def get_default_dataset() -> dict:
    """Carga el dataset CFE por default desde data/cfe_tariffs_2026_abril.json."""
    global _DATASET_CACHE
    if _DATASET_CACHE is None:
        from pathlib import Path

        from .tariff_loader import load_dataset

        path = (
            Path(__file__).resolve().parents[3] / "data" / "cfe_tariffs_2026_abril.json"
        )
        _DATASET_CACHE = load_dataset(path)
    return _DATASET_CACHE
