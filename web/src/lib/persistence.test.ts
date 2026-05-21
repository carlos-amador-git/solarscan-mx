/**
 * persistence tests — Sprint I4 + K1.
 */
import { beforeEach, describe, expect, it } from "vitest";

import {
  clearAll,
  clearDraft,
  deleteCalculation,
  DRAFT_SESSION_ID,
  exportAll,
  getCalculation,
  listCalculations,
  loadDraft,
  purgeExpired,
  renameCalculation,
  RETENTION_DAYS_DRAFT,
  RETENTION_DAYS_SAVED,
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

describe("P0.2 — TTL en cálculos UUID (LFPDPPP)", () => {
  function makeExpiredCalc(id: string, daysAgo: number) {
    const ageMs = daysAgo * 24 * 60 * 60 * 1000;
    const past = new Date(Date.now() - ageMs).toISOString();
    return {
      id,
      name: "Expirado",
      createdAt: past,
      updatedAt: past,
      input: sampleInput,
      output: sampleOutput,
    };
  }

  it("constantes de retención son visibles para la UI", () => {
    expect(RETENTION_DAYS_DRAFT).toBe(7);
    expect(RETENTION_DAYS_SAVED).toBe(30);
  });

  it("listCalculations omite UUID expirado (> 30 días)", () => {
    // Inyectamos un calc expirado directo en localStorage
    const expired = makeExpiredCalc("uuid-expired", 31);
    const fresh = saveCalculation(sampleInput, sampleOutput, "Fresh");
    const raw = JSON.parse(
      window.localStorage.getItem("solarscan-state-v1")!,
    );
    raw.calculations[expired.id] = expired;
    window.localStorage.setItem("solarscan-state-v1", JSON.stringify(raw));

    const list = listCalculations();
    expect(list.find((c) => c.id === "uuid-expired")).toBeUndefined();
    expect(list.find((c) => c.id === fresh.id)).toBeDefined();
  });

  it("listCalculations conserva UUID fresco (29 días)", () => {
    const recent = makeExpiredCalc("uuid-recent", 29);
    const raw = { schemaVersion: 1, calculations: { [recent.id]: recent } };
    window.localStorage.setItem("solarscan-state-v1", JSON.stringify(raw));
    expect(listCalculations().find((c) => c.id === "uuid-recent")).toBeDefined();
  });

  it("getCalculation devuelve null si expiró", () => {
    const expired = makeExpiredCalc("uuid-expired", 31);
    const raw = { schemaVersion: 1, calculations: { [expired.id]: expired } };
    window.localStorage.setItem("solarscan-state-v1", JSON.stringify(raw));
    expect(getCalculation("uuid-expired")).toBeNull();
  });

  it("purgeExpired cuenta correctamente", () => {
    const e1 = makeExpiredCalc("uuid-e1", 35);
    const e2 = makeExpiredCalc("uuid-e2", 40);
    const fresh = makeExpiredCalc("uuid-fresh", 1);
    const raw = {
      schemaVersion: 1,
      calculations: {
        [e1.id]: e1,
        [e2.id]: e2,
        [fresh.id]: fresh,
      },
    };
    window.localStorage.setItem("solarscan-state-v1", JSON.stringify(raw));
    expect(purgeExpired()).toBe(2);
    // Después no debe haber expirados
    expect(purgeExpired()).toBe(0);
    expect(getCalculation("uuid-fresh")).not.toBeNull();
  });

  it("listCalculations limpia expirados como side-effect (escribe back)", () => {
    const expired = makeExpiredCalc("uuid-expired", 35);
    const raw = { schemaVersion: 1, calculations: { [expired.id]: expired } };
    window.localStorage.setItem("solarscan-state-v1", JSON.stringify(raw));

    listCalculations(); // side-effect prune

    const after = JSON.parse(
      window.localStorage.getItem("solarscan-state-v1")!,
    );
    expect(after.calculations["uuid-expired"]).toBeUndefined();
  });
});

describe("P0.2 — clearAll + exportAll (LFPDPPP derechos)", () => {
  it("clearAll borra todo el storage", () => {
    saveCalculation(sampleInput, sampleOutput, "A");
    saveDraft(sampleInput, sampleOutput);
    clearAll();
    expect(listCalculations()).toEqual([]);
    expect(loadDraft()).toBeNull();
  });

  it("clearAll es idempotente cuando no hay nada", () => {
    expect(() => clearAll()).not.toThrow();
  });

  it("exportAll devuelve JSON parseable con retentionPolicy", () => {
    saveCalculation(sampleInput, sampleOutput, "Mi cálculo");
    const dump = exportAll();
    const parsed = JSON.parse(dump);
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.retentionPolicy).toEqual({
      draftDays: 7,
      savedDays: 30,
    });
    expect(parsed.exportedAt).toMatch(/\d{4}-\d{2}-\d{2}T/);
    expect(Object.values(parsed.calculations).length).toBe(1);
  });

  it("exportAll funciona aunque storage esté vacío", () => {
    const dump = exportAll();
    const parsed = JSON.parse(dump);
    expect(parsed.calculations).toEqual({});
  });
});

describe("P2.2 — uuidv4 usa solo crypto.randomUUID", () => {
  it("genera IDs únicos (sin colisión en 100 iters)", () => {
    const ids = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const calc = saveCalculation(sampleInput, sampleOutput);
      ids.add(calc.id);
    }
    expect(ids.size).toBe(100);
  });

  it("IDs son formato UUID v4 (no estructura Math.random custom)", () => {
    const calc = saveCalculation(sampleInput, sampleOutput);
    // UUID v4 estándar: 8-4-4-4-12, versión 4 en posición 14
    expect(calc.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });
});

describe("L2.5.1 NP2.1 — pruneExpired tolera registros legacy/corruptos", () => {
  function setRaw(calculations: Record<string, unknown>) {
    const raw = { schemaVersion: 1, calculations };
    window.localStorage.setItem("solarscan-state-v1", JSON.stringify(raw));
  }

  it("registro sin updatedAt → tratado como expirado (purgeExpired cuenta 1)", () => {
    setRaw({
      "uuid-broken": {
        id: "uuid-broken",
        name: "Legacy",
        createdAt: new Date().toISOString(),
        // updatedAt FALTA — registro corrupto
        input: sampleInput,
        output: sampleOutput,
      },
    });
    expect(purgeExpired()).toBe(1);
    expect(listCalculations()).toEqual([]);
  });

  it("registro con updatedAt inválido (string no parseable) → tratado como expirado", () => {
    setRaw({
      "uuid-bad-date": {
        id: "uuid-bad-date",
        name: "Bad date",
        createdAt: new Date().toISOString(),
        updatedAt: "not-a-date-at-all",
        input: sampleInput,
        output: sampleOutput,
      },
    });
    expect(purgeExpired()).toBe(1);
  });

  it("registro con updatedAt null → tratado como expirado", () => {
    setRaw({
      "uuid-null": {
        id: "uuid-null",
        name: "Null",
        createdAt: new Date().toISOString(),
        updatedAt: null,
        input: sampleInput,
        output: sampleOutput,
      },
    });
    expect(purgeExpired()).toBe(1);
  });

  it("registro normal + uno legacy → solo el legacy se purga", () => {
    saveCalculation(sampleInput, sampleOutput, "Normal");
    const raw = JSON.parse(window.localStorage.getItem("solarscan-state-v1")!);
    raw.calculations["legacy"] = {
      id: "legacy",
      name: "L",
      createdAt: new Date().toISOString(),
      // sin updatedAt
      input: sampleInput,
      output: sampleOutput,
    };
    window.localStorage.setItem("solarscan-state-v1", JSON.stringify(raw));
    expect(purgeExpired()).toBe(1);
    expect(listCalculations()).toHaveLength(1);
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
