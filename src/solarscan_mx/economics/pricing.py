"""Benchmarks públicos de costo de instalación PV residencial en México.

Sirve para mostrar al usuario un rango orientativo de inversión (low/mid/high)
y derivar payback en años. NO sustituye una cotización real de instalador.

## Fuentes (todas públicas y citables)

- **ANES/Asolmex/GIZ/AMIF (2020)** — "Monitor de Información Comercial e Índice
  de Precios de Generación Solar Distribuida". Rango histórico: 1.0-1.4 USD/Wp.
  Citado por PV Magazine México:
  https://www.pv-magazine-mexico.com/2020/04/20/cuanto-cuesta-un-sistema-solar-en-mexico-y-como-se-financia/
- **Benchmarks públicos MX 2025** (consenso de varios proveedores):
  - PGI Energy (pgienergy.mx): $17-$28 MXN/W instalado.
  - Soltactic (soltactic.mx): $85,000-$130,000 MXN para sistemas DAC residenciales.
  - Niko Solar (niko.mx): $110,000-$150,000 MXN sistemas medianos (~5-6 kWp).

## Por qué este rango y no un número exacto

El precio real depende de: (a) marca de panel y cantidad, (b) tipo de inversor
(string vs micro), (c) estructura del techo, (d) ubicación geográfica e impuestos
locales, (e) márgenes del instalador. Mostramos los tres puntos como rango
orientativo, NO como cotización.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

# Rango público MXN/kWp turnkey, residencial 2025. Ver módulo docstring.
# Equivale a 17-28 MXN/W. Mid = aritmética simple de extremos.
BENCHMARK_MXN_PER_KWP_LOW = 17_000.0
BENCHMARK_MXN_PER_KWP_MID = 22_500.0
BENCHMARK_MXN_PER_KWP_HIGH = 28_000.0

BENCHMARK_SOURCE = (
    "ANES/Asolmex/GIZ/AMIF (2020) + benchmarks públicos MX 2025 "
    "(PV Magazine, PGI Energy, Soltactic, Niko Solar). "
    "Rango: $17,000-$28,000 MXN/kWp turnkey residencial."
)

# Panel típico Tier-1 mono 2025 (Jinko, Trina, JA Solar, Canadian Solar).
# Verificable en catálogos públicos de distribuidores MX.
DEFAULT_PANEL_WATTS = 550

PANEL_SOURCE = (
    "Panel Tier-1 monocristalino 2025 estándar mercado MX "
    "(Jinko/Trina/JA Solar/Canadian Solar, módulos 540-580 Wp)."
)


@dataclass(frozen=True)
class InvestmentRange:
    """Rango orientativo de inversión total en MXN."""

    low_mxn: float
    mid_mxn: float
    high_mxn: float
    range_per_kwp_mxn_low: float
    range_per_kwp_mxn_high: float
    source: str


@dataclass(frozen=True)
class SystemRecommendation:
    """Recomendación de tamaño físico del sistema."""

    panels_recommended: int
    panel_watts_assumed: int
    source: str


@dataclass(frozen=True)
class PaybackRange:
    """Rango de payback en años (low = optimista, high = conservador)."""

    payback_years_low: float
    payback_years_high: float
    note: str


def estimate_investment(capacity_kw: float) -> InvestmentRange:
    """Calcula rango orientativo de inversión para una capacidad dada.

    >>> r = estimate_investment(5.0)
    >>> r.low_mxn, r.mid_mxn, r.high_mxn
    (85000.0, 112500.0, 140000.0)
    """
    if capacity_kw <= 0:
        raise ValueError(f"capacity_kw debe ser >0, recibí {capacity_kw}")
    return InvestmentRange(
        low_mxn=round(capacity_kw * BENCHMARK_MXN_PER_KWP_LOW, 2),
        mid_mxn=round(capacity_kw * BENCHMARK_MXN_PER_KWP_MID, 2),
        high_mxn=round(capacity_kw * BENCHMARK_MXN_PER_KWP_HIGH, 2),
        range_per_kwp_mxn_low=BENCHMARK_MXN_PER_KWP_LOW,
        range_per_kwp_mxn_high=BENCHMARK_MXN_PER_KWP_HIGH,
        source=BENCHMARK_SOURCE,
    )


def recommend_system(
    capacity_kw: float, panel_watts: int = DEFAULT_PANEL_WATTS
) -> SystemRecommendation:
    """Calcula número de paneles necesarios para `capacity_kw`.

    Redondea hacia arriba: 5 kWp / 550 W = 9.09 → 10 paneles.

    >>> recommend_system(5.0).panels_recommended
    10
    >>> recommend_system(3.3, panel_watts=550).panels_recommended
    6
    """
    if capacity_kw <= 0:
        raise ValueError(f"capacity_kw debe ser >0, recibí {capacity_kw}")
    if panel_watts <= 0:
        raise ValueError(f"panel_watts debe ser >0, recibí {panel_watts}")
    n = math.ceil((capacity_kw * 1000.0) / panel_watts)
    return SystemRecommendation(
        panels_recommended=n,
        panel_watts_assumed=panel_watts,
        source=PANEL_SOURCE,
    )


def estimate_payback(
    annual_savings_mxn: float, investment: InvestmentRange
) -> PaybackRange:
    """Calcula payback simple (sin tasa de descuento) low/high desde rango inversión.

    payback_low = inversión_low / ahorro (escenario optimista, instalador barato)
    payback_high = inversión_high / ahorro (escenario conservador)

    >>> inv = InvestmentRange(85000, 112500, 140000, 17000, 28000, "")
    >>> p = estimate_payback(15000, inv)
    >>> p.payback_years_low, p.payback_years_high
    (5.7, 9.3)
    """
    if annual_savings_mxn <= 0:
        raise ValueError(
            f"annual_savings_mxn debe ser >0 para calcular payback "
            f"(recibí {annual_savings_mxn})"
        )
    return PaybackRange(
        payback_years_low=round(investment.low_mxn / annual_savings_mxn, 1),
        payback_years_high=round(investment.high_mxn / annual_savings_mxn, 1),
        note=(
            "Payback simple (sin descontar inflación CFE ni tasa de oportunidad). "
            "Para NPV/IRR consulta /estimate con parámetros financieros."
        ),
    )
