import { describe, expect, it } from "vitest";

import {
  DEFAULT_FINANCIAL_STATE,
  financialFormToApi,
  type FinancialFormState,
} from "./FinancialForm";

describe("financialFormToApi", () => {
  it("convierte porcentajes a decimales (10% → 0.10)", () => {
    const state: FinancialFormState = {
      discountRate: "10",
      inflationRate: "6",
      lifetimeYears: "25",
      degradation: "0.5",
    };
    const result = financialFormToApi(state);
    expect(result.discount_rate).toBe(0.10);
    expect(result.electricity_inflation_rate).toBe(0.06);
    expect(result.annual_degradation).toBe(0.005);
  });

  it("system_lifetime_years queda como entero, no se divide", () => {
    const result = financialFormToApi({
      ...DEFAULT_FINANCIAL_STATE,
      lifetimeYears: "30",
    });
    expect(result.system_lifetime_years).toBe(30);
  });

  it("DEFAULT_FINANCIAL_STATE mapea a defaults documentados del backend", () => {
    const result = financialFormToApi(DEFAULT_FINANCIAL_STATE);
    expect(result.discount_rate).toBe(0.10);          // Banxico CETES 28d
    expect(result.electricity_inflation_rate).toBe(0.06);  // DOF CFE
    expect(result.system_lifetime_years).toBe(25);     // Tier-1 warranty
    expect(result.annual_degradation).toBe(0.005);     // NREL Jordan/Kurtz
  });

  it("parseInt usa base 10 — no octal con prefijos", () => {
    // "025" no debe ser interpretado como octal (21)
    const result = financialFormToApi({
      ...DEFAULT_FINANCIAL_STATE,
      lifetimeYears: "025",
    });
    expect(result.system_lifetime_years).toBe(25);
  });
});
