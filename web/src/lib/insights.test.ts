/**
 * insights tests — Sprint I5.
 */
import { describe, expect, it } from "vitest";

import { deriveInsights } from "./insights";
import type { EstimateResponse } from "@/lib/api";

const baseResult: EstimateResponse = {
  location: { lat: 19.4, lon: -99.1 },
  pv: {
    annual_kwh: 8000,
    specific_yield_kwh_per_kw: 1600,
    capacity_factor: 0.18,
  },
  system: { panels_recommended: 12, panel_watts_assumed: 400, source: "test" },
  investment: {
    low_mxn: 80000,
    mid_mxn: 105000,
    high_mxn: 130000,
    range_per_kwp_mxn_low: 16000,
    range_per_kwp_mxn_high: 26000,
    source: "test",
  },
  payback: {
    payback_years_low: 6,
    payback_years_high: 9,
    note: "",
  },
  financial: null,
  economics: {
    annual_savings_mxn: 15000,
    tariff_category: "1A",
    note: null,
  },
};

describe("deriveInsights", () => {
  it("returns risks + tips arrays", () => {
    const { risks, tips } = deriveInsights({ result: baseResult });
    expect(Array.isArray(risks)).toBe(true);
    expect(Array.isArray(tips)).toBe(true);
  });

  it("flags low yield", () => {
    const r = { ...baseResult, pv: { ...baseResult.pv, specific_yield_kwh_per_kw: 1200 } };
    const { risks } = deriveInsights({ result: r });
    expect(risks.some((i) => i.id === "low_yield")).toBe(true);
  });

  it("flags high payback (>10)", () => {
    const r = {
      ...baseResult,
      payback: { ...baseResult.payback!, payback_years_high: 12 },
    };
    const { risks } = deriveInsights({ result: r });
    expect(risks.some((i) => i.id === "high_payback")).toBe(true);
  });

  it("tip for DAC tariff", () => {
    const r = {
      ...baseResult,
      economics: { ...baseResult.economics, tariff_category: "DAC" },
    };
    const { tips } = deriveInsights({ result: r });
    expect(tips.some((i) => i.id === "dac_tariff")).toBe(true);
  });

  it("tip when roof has room", () => {
    const { tips } = deriveInsights({
      result: baseResult,
      capacity_kw: 4,
      areaRecommendedKwp: 8,
    });
    expect(tips.some((i) => i.id === "roof_has_room")).toBe(true);
  });

  it("tip excellent yield (>= 1700)", () => {
    const r = { ...baseResult, pv: { ...baseResult.pv, specific_yield_kwh_per_kw: 1750 } };
    const { tips } = deriveInsights({ result: r });
    expect(tips.some((i) => i.id === "excellent_yield")).toBe(true);
  });

  it("risk when no economics savings (no tariff)", () => {
    const r = {
      ...baseResult,
      economics: { ...baseResult.economics, annual_savings_mxn: null },
    };
    const { risks } = deriveInsights({ result: r });
    expect(risks.some((i) => i.id === "no_savings_data")).toBe(true);
  });

  it("caps at 3 items each", () => {
    const r = {
      ...baseResult,
      pv: {
        annual_kwh: 1000,
        specific_yield_kwh_per_kw: 1000, // low_yield
        capacity_factor: 0.1, // low_cf
      },
      payback: {
        payback_years_low: 11,
        payback_years_high: 13, // high_payback
        note: "",
        source: "test",
      },
      economics: {
        annual_savings_mxn: null, // no_savings_data
        tariff_category: null,
        note: null,
      },
    };
    const { risks } = deriveInsights({ result: r });
    expect(risks.length).toBeLessThanOrEqual(3);
  });
});
