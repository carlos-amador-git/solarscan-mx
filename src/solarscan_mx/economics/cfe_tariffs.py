"""Tarifas CFE doméstica (1, 1A-1F, DAC) — modelo simplificado MVP.

Fuente: Acuerdo CFE de tarifas finales doméstico mensual (publicación pública).
Las cifras concretas son configurables y deben actualizarse contra el archivo
oficial vigente. Aquí encapsulamos sólo la ESTRUCTURA y la lógica de aplicación.

NO inventamos cifras: los `default_*` cargan desde un JSON externo si está disponible
y, si no, exponen API para inyectar valores. Esto evita el anti-pattern de sunscan-app
de hardcodear tarifas que envejecen sin trazabilidad.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import StrEnum


class TariffCategory(StrEnum):
    """Categorías domésticas CFE.

    Asignación por zona térmica (temperatura mínima media en verano según CFE):
      - 1   : zonas templadas (sin clasificación térmica especial)
      - 1A  : ≥ 25 °C
      - 1B  : ≥ 28 °C
      - 1C  : ≥ 30 °C
      - 1D  : ≥ 31 °C
      - 1E  : ≥ 32 °C
      - 1F  : ≥ 33 °C (más subsidiada)
      - DAC : Doméstico Alto Consumo (sin subsidio, aplica al rebasar consumo medio)
    """

    T1 = "1"
    T1A = "1A"
    T1B = "1B"
    T1C = "1C"
    T1D = "1D"
    T1E = "1E"
    T1F = "1F"
    DAC = "DAC"


@dataclass(frozen=True)
class TariffBlock:
    """Un bloque de la tarifa escalonada.

    Ejemplo (Tarifa 1 hipotética, NO oficial — debe inyectarse):
      TariffBlock(upper_kwh=75, price_mxn_per_kwh=0.99)
      TariffBlock(upper_kwh=140, price_mxn_per_kwh=1.20)
      TariffBlock(upper_kwh=None, price_mxn_per_kwh=3.60)  # excedente
    """

    upper_kwh: float | None  # None = bloque final sin tope
    price_mxn_per_kwh: float

    def __post_init__(self) -> None:
        if self.upper_kwh is not None and self.upper_kwh <= 0:
            raise ValueError(f"upper_kwh debe ser > 0 o None, recibido {self.upper_kwh}")
        if self.price_mxn_per_kwh < 0:
            raise ValueError(f"price_mxn_per_kwh debe ser ≥ 0, recibido {self.price_mxn_per_kwh}")


@dataclass(frozen=True)
class TariffSchedule:
    """Esquema tarifario completo para una categoría."""

    category: TariffCategory
    blocks: tuple[TariffBlock, ...] = field(default_factory=tuple)
    fixed_charge_mxn: float = 0.0      # cargo fijo bimestral si aplica (DAC)
    iva_rate: float = 0.16             # IVA federal MX

    def __post_init__(self) -> None:
        if not self.blocks:
            raise ValueError("blocks no puede estar vacío")
        # Bloques deben venir ordenados ascendente y terminar con upper=None
        prev_upper: float | None = 0.0
        for i, b in enumerate(self.blocks):
            is_last = i == len(self.blocks) - 1
            if not is_last and b.upper_kwh is None:
                raise ValueError("solo el último bloque puede tener upper_kwh=None")
            if is_last and b.upper_kwh is not None:
                raise ValueError("último bloque DEBE tener upper_kwh=None (excedente)")
            if b.upper_kwh is not None and prev_upper is not None and b.upper_kwh <= prev_upper:
                raise ValueError("blocks deben estar ordenados por upper_kwh ascendente")
            prev_upper = b.upper_kwh


def calculate_bill_mxn(consumption_kwh: float, schedule: TariffSchedule) -> float:
    """Factura en MXN dado consumo bimestral y esquema tarifario.

    Aplica precio escalonado por bloques + cargo fijo + IVA.
    """
    if consumption_kwh < 0:
        raise ValueError(f"consumption_kwh debe ser ≥ 0, recibido {consumption_kwh}")

    remaining = consumption_kwh
    subtotal = schedule.fixed_charge_mxn
    prev_upper = 0.0

    for block in schedule.blocks:
        if remaining <= 0:
            break
        if block.upper_kwh is None:
            block_kwh = remaining
        else:
            block_kwh = min(remaining, block.upper_kwh - prev_upper)
            prev_upper = block.upper_kwh
        subtotal += block_kwh * block.price_mxn_per_kwh
        remaining -= block_kwh

    return subtotal * (1 + schedule.iva_rate)


def annual_savings_mxn(
    annual_consumption_kwh: float,
    annual_pv_kwh: float,
    schedule: TariffSchedule,
) -> float:
    """Ahorro anual: factura sin PV − factura con PV (neteo simple).

    Asume neteo en kWh anual (modelo conservador). Net metering CFE real
    es por periodo y con caps; refinaremos cuando integremos OXXO/CFE billing.
    """
    if annual_pv_kwh < 0 or annual_consumption_kwh < 0:
        raise ValueError("kWh deben ser ≥ 0")
    bill_without = calculate_bill_mxn(annual_consumption_kwh, schedule)
    net_consumption = max(0, annual_consumption_kwh - annual_pv_kwh)
    bill_with = calculate_bill_mxn(net_consumption, schedule)
    return bill_without - bill_with
