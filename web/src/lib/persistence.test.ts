/**
 * persistence tests — Sprint I4 + K1.
 */
import { beforeEach, describe, expect, it } from "vitest";

import {
  clearDraft,
  deleteCalculation,
  DRAFT_SESSION_ID,
  getCalculation,
  listCalculations,
  loadDraft,
  renameCalculation,
  saveCalculation,
  saveDraft,
  suggestName,
  type CalculationInput,
} from "./persistence";
import type { EstimateResponse } from "@/lib/api";

const sampleInput: CalculationInput = {
  lat: 19.43,
  lon: -99.13,
  capacity_kw: 5,
  tilt_deg: 20,
  azimuth_deg: 180,
};

const sampleOutput: EstimateResponse = {
  location: { lat: 19.43, lon: -99.13 },
  pv: { annual_kwh: 8000, specific_yield_kwh_per_kw: 1600, capacity_factor: 0.18 },
  system: { panels_recommended: 12, panel_watts_assumed: 400, source: "test" },
  investment: {
    low_mxn: 80000,
    mid_mxn: 105000,
    high_mxn: 130000,
    range_per_kwp_mxn_low: 16000,
    range_per_kwp_mxn_high: 26000,
    source: "test",
  },
  payback: null,
  financial: null,
  economics: { annual_savings_mxn: null, tariff_category: null, note: null },
};

beforeEach(() => {
  if (typeof window !== "undefined") window.localStorage.clear();
});

describe("draft autosave", () => {
  it("loadDraft returns null when empty", () => {
    expect(loadDraft()).toBeNull();
  });

  it("saveDraft + loadDraft roundtrips", () => {
    saveDraft(sampleInput, sampleOutput);
    const draft = loadDraft();
    expect(draft).not.toBeNull();
    expect(draft?.id).toBe(DRAFT_SESSION_ID);
    expect(draft?.input.capacity_kw).toBe(5);
    expect(draft?.output?.pv.annual_kwh).toBe(8000);
  });

  it("clearDraft removes it but keeps user calcs", () => {
    saveDraft(sampleInput, sampleOutput);
    const userCalc = saveCalculation(sampleInput, sampleOutput);
    clearDraft();
    expect(loadDraft()).toBeNull();
    expect(getCalculation(userCalc.id)?.id).toBe(userCalc.id);
  });
});

describe("saveCalculation + list", () => {
  it("saves with UUID and auto name", () => {
    const calc = saveCalculation(sampleInput, sampleOutput);
    expect(calc.id).not.toBe(DRAFT_SESSION_ID);
    expect(calc.name).toContain("kWp");
    expect(calc.input).toEqual(sampleInput);
  });

  it("listCalculations returns saved excluding draft, sorted desc", async () => {
    saveDraft(sampleInput, sampleOutput);
    const a = saveCalculation(sampleInput, sampleOutput, "A");
    // small delay to ensure ordering by createdAt is deterministic
    await new Promise((r) => setTimeout(r, 5));
    const b = saveCalculation(sampleInput, sampleOutput, "B");
    const list = listCalculations();
    expect(list.length).toBe(2);
    expect(list[0].id).toBe(b.id); // newest first
    expect(list[1].id).toBe(a.id);
    expect(list.find((c) => c.id === DRAFT_SESSION_ID)).toBeUndefined();
  });

  it("deleteCalculation removes by id", () => {
    const a = saveCalculation(sampleInput, sampleOutput, "A");
    deleteCalculation(a.id);
    expect(getCalculation(a.id)).toBeNull();
  });

  it("renameCalculation updates name + returns true", () => {
    const a = saveCalculation(sampleInput, sampleOutput, "Original");
    const ok = renameCalculation(a.id, "Cambiado");
    expect(ok).toBe(true);
    expect(getCalculation(a.id)?.name).toBe("Cambiado");
  });

  it("renameCalculation returns false for unknown id", () => {
    expect(renameCalculation("nonexistent-id", "x")).toBe(false);
  });
});

describe("suggestName", () => {
  it("includes capacity + coords", () => {
    const n = suggestName(sampleInput);
    expect(n).toContain("5 kWp");
    expect(n).toContain("19.43");
    expect(n).toContain("-99.13");
  });

  it("handles decimal capacity (4.5 → 4.5)", () => {
    const n = suggestName({ ...sampleInput, capacity_kw: 4.5 });
    expect(n).toContain("4.5 kWp");
  });
});
