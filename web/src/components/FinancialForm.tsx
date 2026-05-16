"use client";

/**
 * FinancialForm — Sprint B2.
 *
 * Form colapsable que captura los 4 inputs financieros opcionales:
 * tasa de descuento, inflación CFE, vida útil del sistema, degradación
 * anual del panel. Cada input muestra su default y la fuente citada.
 *
 * Cuando está abierto, el padre envía un objeto `financial: {...}` al
 * endpoint /estimate. Cuando está cerrado, no se envía nada y el response
 * trae `financial: null`.
 */
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type FinancialFormState = {
  discountRate: string;
  inflationRate: string;
  lifetimeYears: string;
  degradation: string;
};

export const DEFAULT_FINANCIAL_STATE: FinancialFormState = {
  discountRate: "10",       // %
  inflationRate: "6",       // %
  lifetimeYears: "25",      // años
  degradation: "0.5",       // %
};

type Props = {
  values: FinancialFormState;
  onChange: (next: FinancialFormState) => void;
};

export function FinancialForm({ values, onChange }: Props) {
  const set = <K extends keyof FinancialFormState>(
    key: K,
    val: FinancialFormState[K],
  ) => onChange({ ...values, [key]: val });

  return (
    <div className="space-y-4 rounded-md border border-emerald-100 bg-emerald-50/30 p-4">
      <p className="text-xs text-muted-foreground">
        Defaults verificables: Banxico CETES 28d, DOF acuerdos CRE, NREL Jordan/Kurtz 2012.
        Puedes sobrescribir cualquier valor.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="fin-discount" className="text-xs">
            Tasa de descuento (%)
          </Label>
          <Input
            id="fin-discount"
            type="number"
            step="0.5"
            min="0.1"
            max="99"
            value={values.discountRate}
            onChange={(e) => set("discountRate", e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="fin-inflation" className="text-xs">
            Inflación CFE anual (%)
          </Label>
          <Input
            id="fin-inflation"
            type="number"
            step="0.5"
            min="0"
            max="99"
            value={values.inflationRate}
            onChange={(e) => set("inflationRate", e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="fin-lifetime" className="text-xs">
            Vida útil (años)
          </Label>
          <Input
            id="fin-lifetime"
            type="number"
            step="1"
            min="1"
            max="40"
            value={values.lifetimeYears}
            onChange={(e) => set("lifetimeYears", e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="fin-degradation" className="text-xs">
            Degradación anual (%)
          </Label>
          <Input
            id="fin-degradation"
            type="number"
            step="0.1"
            min="0"
            max="9.9"
            value={values.degradation}
            onChange={(e) => set("degradation", e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}

export function financialFormToApi(state: FinancialFormState) {
  return {
    discount_rate: parseFloat(state.discountRate) / 100,
    electricity_inflation_rate: parseFloat(state.inflationRate) / 100,
    system_lifetime_years: parseInt(state.lifetimeYears, 10),
    annual_degradation: parseFloat(state.degradation) / 100,
  };
}
