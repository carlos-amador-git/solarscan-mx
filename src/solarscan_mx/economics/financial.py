"""Análisis financiero: NPV, IRR y breakeven year para inversiones PV.

Modelo simplificado pero defendible:
- Año 0: salida = inversión inicial (negativa)
- Años 1..N: entrada = ahorro anual ajustado por inflación CFE menos
  degradación del panel
- Vida útil: 25 años (estándar industria, garantía Tier-1 module)

## Fuentes citables (cada default trae su justificación)

- **Tasa de descuento default 10%**: Banxico CETES 28d 2023-2025 (~10-11%) +
  spread cero (asumimos costo de oportunidad ≈ tasa libre de riesgo de
  corto plazo MXN). https://www.banxico.org.mx
- **Inflación CFE default 6%**: histórico ajustes DOF acuerdos CRE 2018-2025
  (CRE A/064/2018, ajustes trimestrales). Es un promedio conservador del
  acumulado en pesos nominales — la cifra real fluctúa con stack tarifario.
- **Vida útil default 25 años**: garantía estándar Tier-1 monocristalino
  (Jinko, Trina, JA Solar, Canadian Solar) — 80% de potencia a 25 años.
- **Degradación default 0.5%/año**: NREL Photovoltaic Degradation Rates
  (Jordan & Kurtz 2012, median rate). https://www.nrel.gov/docs/fy12osti/51664.pdf

Decisión de scope: NO modelamos costo de mantenimiento ni reposición de
inversor (se justifica con margen del rango high del costo turnkey). Si
el usuario quiere modelo más granular → cotización real con instalador.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import numpy_financial as npf

DEFAULT_DISCOUNT_RATE = 0.10
DEFAULT_ELECTRICITY_INFLATION = 0.06
DEFAULT_SYSTEM_LIFETIME_YEARS = 25
DEFAULT_PANEL_DEGRADATION = 0.005

FINANCIAL_DEFAULTS_SOURCE = (
    "Defaults: tasa 10% (Banxico CETES 28d 2023-2025), "
    "inflación CFE 6% (DOF 2018-2025), "
    "vida útil 25 años (garantía Tier-1), "
    "degradación 0.5%/año (NREL Jordan/Kurtz 2012)."
)


@dataclass(frozen=True)
class FinancialInputs:
    """Parámetros financieros del análisis. Todos opcionales con defaults."""

    discount_rate: float = DEFAULT_DISCOUNT_RATE
    electricity_inflation_rate: float = DEFAULT_ELECTRICITY_INFLATION
    system_lifetime_years: int = DEFAULT_SYSTEM_LIFETIME_YEARS
    annual_degradation: float = DEFAULT_PANEL_DEGRADATION

    def validate(self) -> None:
        """Validaciones explícitas para errores 422 tempranos."""
        if not 0 < self.discount_rate < 1:
            raise ValueError(
                f"discount_rate debe estar en (0, 1), recibí {self.discount_rate}"
            )
        if not 0 <= self.electricity_inflation_rate < 1:
            raise ValueError(
                f"electricity_inflation_rate debe estar en [0, 1), "
                f"recibí {self.electricity_inflation_rate}"
            )
        if not 1 <= self.system_lifetime_years <= 40:
            raise ValueError(
                f"system_lifetime_years debe estar en [1, 40], "
                f"recibí {self.system_lifetime_years}"
            )
        if not 0 <= self.annual_degradation < 0.1:
            raise ValueError(
                f"annual_degradation debe estar en [0, 0.1), "
                f"recibí {self.annual_degradation}"
            )


@dataclass(frozen=True)
class FinancialResult:
    """NPV, IRR y breakeven year para una inversión dada."""

    npv_mxn: float
    irr_percent: float | None  # None si no converge
    breakeven_year: int | None  # None si no recupera en system_lifetime_years
    cumulative_savings_lifetime_mxn: float
    inputs: FinancialInputs
    source: str


def _cashflows(
    investment_mxn: float,
    annual_savings_mxn: float,
    inputs: FinancialInputs,
) -> np.ndarray:
    """Construye serie de cashflows año-a-año.

    Año 0: -investment_mxn
    Año t (1..N): savings_year_t = annual_savings_mxn
                    * (1 + inflation)^t-1
                    * (1 - degradation)^t-1

    Por simplicidad, modelamos la inflación CFE como crecimiento compuesto
    del ahorro (el ahorro se traduce a kWh evitados × tarifa CFE creciente).
    """
    flows = [-investment_mxn]
    for t in range(1, inputs.system_lifetime_years + 1):
        inflation_factor = (1 + inputs.electricity_inflation_rate) ** (t - 1)
        degradation_factor = (1 - inputs.annual_degradation) ** (t - 1)
        flows.append(annual_savings_mxn * inflation_factor * degradation_factor)
    return np.array(flows)


def compute_financials(
    investment_mxn: float,
    annual_savings_mxn: float,
    inputs: FinancialInputs | None = None,
) -> FinancialResult:
    """Calcula NPV/IRR/breakeven para un proyecto PV.

    >>> r = compute_financials(112_500, 15_000)
    >>> r.npv_mxn > 0  # Defaults: ahorro 15k vs inv 112.5k → positivo a 25 años
    True
    >>> r.irr_percent is not None
    True
    """
    if investment_mxn <= 0:
        raise ValueError(f"investment_mxn debe ser >0, recibí {investment_mxn}")
    if annual_savings_mxn <= 0:
        raise ValueError(
            f"annual_savings_mxn debe ser >0, recibí {annual_savings_mxn}"
        )

    if inputs is None:
        inputs = FinancialInputs()
    inputs.validate()

    flows = _cashflows(investment_mxn, annual_savings_mxn, inputs)
    npv = float(npf.npv(inputs.discount_rate, flows))

    # IRR puede no converger si el proyecto nunca cubre la inversión.
    irr_raw = npf.irr(flows)
    irr_percent = (
        None
        if irr_raw is None or np.isnan(irr_raw)
        else round(float(irr_raw) * 100, 2)
    )

    # Breakeven: primer año con cashflow acumulado ≥ 0.
    cumulative = np.cumsum(flows)
    breakeven_indices = np.where(cumulative >= 0)[0]
    breakeven_year = (
        int(breakeven_indices[0]) if len(breakeven_indices) > 0 else None
    )

    return FinancialResult(
        npv_mxn=round(npv, 2),
        irr_percent=irr_percent,
        breakeven_year=breakeven_year,
        cumulative_savings_lifetime_mxn=round(float(flows[1:].sum()), 2),
        inputs=inputs,
        source=FINANCIAL_DEFAULTS_SOURCE,
    )
