/**
 * persistence tests — Sprint I4 + K1 + L2.5 + L2.5.1 + M3 (P2.1 refactor).
 *
 * Storage shape v2: { schemaVersion: 2, activeDraft, savedCalculations }
 * (v1 legacy: { schemaVersion: 1, calculations: { [id]: ... } })
 *
 * Algunos tests siguen inyectando v1 a propósito para validar la migración
 * silenciosa v1→v2 al primer readRaw.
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

  it("listCalculations returns saved only (no draft), sorted desc", async () => {
    saveDraft(sampleInput, sampleOutput);
    const a = saveCalculation(sampleInput, sampleOutput, "A");
    await new Promise((r) => setTimeout(r, 5));
    const b = saveCalculation(sampleInput, sampleOutput, "B");
    const list = listCalculations();
    expect(list.length).toBe(2);
    expect(list[0].id).toBe(b.id);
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

  it("getCalculation NUNCA devuelve el draft aunque exista", () => {
    saveDraft(sampleInput, sampleOutput);
    // draft está en su propio slot v2; getCalculation solo lee savedCalculations.
    expect(getCalculation(DRAFT_SESSION_ID)).toBeNull();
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

  function setV2WithSaved(saved: Record<string, unknown>) {
    const raw = { schemaVersion: 2, activeDraft: null, savedCalculations: saved };
    window.localStorage.setItem("solarscan-state-v2", JSON.stringify(raw));
  }

  it("constantes de retención son visibles para la UI", () => {
    expect(RETENTION_DAYS_DRAFT).toBe(7);
    expect(RETENTION_DAYS_SAVED).toBe(30);
  });

  it("listCalculations omite UUID expirado (> 30 días)", () => {
    const expired = makeExpiredCalc("uuid-expired", 31);
    const fresh = saveCalculation(sampleInput, sampleOutput, "Fresh");
    const raw = JSON.parse(window.localStorage.getItem("solarscan-state-v2")!);
    raw.savedCalculations[expired.id] = expired;
    window.localStorage.setItem("solarscan-state-v2", JSON.stringify(raw));

    const list = listCalculations();
    expect(list.find((c) => c.id === "uuid-expired")).toBeUndefined();
    expect(list.find((c) => c.id === fresh.id)).toBeDefined();
  });

  it("listCalculations conserva UUID fresco (29 días)", () => {
    const recent = makeExpiredCalc("uuid-recent", 29);
    setV2WithSaved({ [recent.id]: recent });
    expect(listCalculations().find((c) => c.id === "uuid-recent")).toBeDefined();
  });

  it("getCalculation devuelve null si expiró", () => {
    const expired = makeExpiredCalc("uuid-expired", 31);
    setV2WithSaved({ [expired.id]: expired });
    expect(getCalculation("uuid-expired")).toBeNull();
  });

  it("purgeExpired cuenta correctamente (3 → 2 → 0)", () => {
    const e1 = makeExpiredCalc("uuid-e1", 35);
    const e2 = makeExpiredCalc("uuid-e2", 40);
    const fresh = makeExpiredCalc("uuid-fresh", 1);
    setV2WithSaved({
      [e1.id]: e1,
      [e2.id]: e2,
      [fresh.id]: fresh,
    });
    expect(purgeExpired()).toBe(2);
    expect(purgeExpired()).toBe(0);
    expect(getCalculation("uuid-fresh")).not.toBeNull();
  });

  it("listCalculations limpia expirados como side-effect (escribe back v2)", () => {
    const expired = makeExpiredCalc("uuid-expired", 35);
    setV2WithSaved({ [expired.id]: expired });

    listCalculations();

    const after = JSON.parse(
      window.localStorage.getItem("solarscan-state-v2")!,
    );
    expect(after.savedCalculations["uuid-expired"]).toBeUndefined();
  });

  it("draft expirado (>7d) no aparece en loadDraft + purgeExpired lo cuenta", () => {
    const past = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();
    const raw = {
      schemaVersion: 2,
      activeDraft: {
        input: sampleInput,
        output: sampleOutput,
        createdAt: past,
        updatedAt: past,
      },
      savedCalculations: {},
    };
    window.localStorage.setItem("solarscan-state-v2", JSON.stringify(raw));
    expect(loadDraft()).toBeNull();
    expect(purgeExpired()).toBe(1);
  });
});

describe("P0.2 — clearAll + exportAll (LFPDPPP derechos)", () => {
  it("clearAll borra todo el storage (v1 + v2)", () => {
    saveCalculation(sampleInput, sampleOutput, "A");
    saveDraft(sampleInput, sampleOutput);
    // Inyectamos v1 legacy también para confirmar que clearAll lo borra.
    window.localStorage.setItem(
      "solarscan-state-v1",
      JSON.stringify({ schemaVersion: 1, calculations: {} }),
    );
    clearAll();
    expect(listCalculations()).toEqual([]);
    expect(loadDraft()).toBeNull();
    expect(window.localStorage.getItem("solarscan-state-v1")).toBeNull();
    expect(window.localStorage.getItem("solarscan-state-v2")).toBeNull();
  });

  it("clearAll es idempotente cuando no hay nada", () => {
    expect(() => clearAll()).not.toThrow();
  });

  it("exportAll devuelve JSON parseable con retentionPolicy v2", () => {
    saveCalculation(sampleInput, sampleOutput, "Mi cálculo");
    const dump = exportAll();
    const parsed = JSON.parse(dump);
    expect(parsed.schemaVersion).toBe(2);
    expect(parsed.retentionPolicy).toEqual({
      draftDays: 7,
      savedDays: 30,
    });
    expect(parsed.exportedAt).toMatch(/\d{4}-\d{2}-\d{2}T/);
    expect(Object.values(parsed.savedCalculations).length).toBe(1);
    expect(parsed.activeDraft).toBeNull();
  });

  it("exportAll incluye activeDraft cuando existe", () => {
    saveDraft(sampleInput, sampleOutput);
    const parsed = JSON.parse(exportAll());
    expect(parsed.activeDraft).not.toBeNull();
    expect(parsed.activeDraft.input.capacity_kw).toBe(5);
  });

  it("exportAll funciona aunque storage esté vacío", () => {
    const dump = exportAll();
    const parsed = JSON.parse(dump);
    expect(parsed.savedCalculations).toEqual({});
    expect(parsed.activeDraft).toBeNull();
  });
});

describe("P2.2 — uuidv4 usa solo crypto.randomUUID / getRandomValues", () => {
  it("genera IDs únicos (sin colisión en 100 iters)", () => {
    const ids = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const calc = saveCalculation(sampleInput, sampleOutput);
      ids.add(calc.id);
    }
    expect(ids.size).toBe(100);
  });

  it("IDs son formato UUID v4", () => {
    const calc = saveCalculation(sampleInput, sampleOutput);
    expect(calc.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });
});

describe("L2.5.1 NP2.1 — pruneExpired tolera registros corruptos", () => {
  function setV2Saved(saved: Record<string, unknown>) {
    const raw = { schemaVersion: 2, activeDraft: null, savedCalculations: saved };
    window.localStorage.setItem("solarscan-state-v2", JSON.stringify(raw));
  }

  it("registro sin updatedAt → tratado como expirado", () => {
    setV2Saved({
      "uuid-broken": {
        id: "uuid-broken",
        name: "Legacy",
        createdAt: new Date().toISOString(),
        input: sampleInput,
        output: sampleOutput,
      },
    });
    expect(purgeExpired()).toBe(1);
    expect(listCalculations()).toEqual([]);
  });

  it("registro con updatedAt no parseable → tratado como expirado", () => {
    setV2Saved({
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
    setV2Saved({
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

  it("mezcla normal + legacy → solo legacy se purga", () => {
    saveCalculation(sampleInput, sampleOutput, "Normal");
    const raw = JSON.parse(window.localStorage.getItem("solarscan-state-v2")!);
    raw.savedCalculations["legacy"] = {
      id: "legacy",
      name: "L",
      createdAt: new Date().toISOString(),
      input: sampleInput,
      output: sampleOutput,
    };
    window.localStorage.setItem("solarscan-state-v2", JSON.stringify(raw));
    expect(purgeExpired()).toBe(1);
    expect(listCalculations()).toHaveLength(1);
  });
});

describe("M3 — Migración silenciosa v1 → v2", () => {
  it("storage v1 con draft + saved migra a v2 separando los slots", () => {
    const now = new Date().toISOString();
    const v1 = {
      schemaVersion: 1,
      calculations: {
        draft_session: {
          id: "draft_session",
          name: "Sesión actual",
          createdAt: now,
          updatedAt: now,
          input: sampleInput,
          output: sampleOutput,
        },
        "uuid-real-1": {
          id: "uuid-real-1",
          name: "Real",
          createdAt: now,
          updatedAt: now,
          input: sampleInput,
          output: sampleOutput,
        },
      },
    };
    window.localStorage.setItem("solarscan-state-v1", JSON.stringify(v1));

    // Primer acceso dispara migración.
    const list = listCalculations();
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe("uuid-real-1");

    // loadDraft debe encontrar el draft migrado.
    const draft = loadDraft();
    expect(draft?.input.capacity_kw).toBe(5);

    // El key v1 debe estar borrado y el v2 escrito.
    expect(window.localStorage.getItem("solarscan-state-v1")).toBeNull();
    const v2 = JSON.parse(window.localStorage.getItem("solarscan-state-v2")!);
    expect(v2.schemaVersion).toBe(2);
    expect(v2.activeDraft).not.toBeNull();
    expect(v2.savedCalculations["uuid-real-1"]).toBeDefined();
  });

  it("storage v1 SIN draft migra solo savedCalculations", () => {
    const now = new Date().toISOString();
    const v1 = {
      schemaVersion: 1,
      calculations: {
        "uuid-only": {
          id: "uuid-only",
          name: "Solo",
          createdAt: now,
          updatedAt: now,
          input: sampleInput,
          output: sampleOutput,
        },
      },
    };
    window.localStorage.setItem("solarscan-state-v1", JSON.stringify(v1));
    expect(loadDraft()).toBeNull();
    expect(getCalculation("uuid-only")).not.toBeNull();
  });

  it("storage v1 vacío migra a v2 vacío", () => {
    const v1 = { schemaVersion: 1, calculations: {} };
    window.localStorage.setItem("solarscan-state-v1", JSON.stringify(v1));
    expect(listCalculations()).toEqual([]);
    expect(loadDraft()).toBeNull();
  });

  it("v2 existente NO se sobreescribe aunque haya v1 también", () => {
    // v2 con un cálculo válido
    const now = new Date().toISOString();
    const v2 = {
      schemaVersion: 2,
      activeDraft: null,
      savedCalculations: {
        "v2-wins": {
          id: "v2-wins",
          name: "V2 ganador",
          createdAt: now,
          updatedAt: now,
          input: sampleInput,
          output: sampleOutput,
        },
      },
    };
    window.localStorage.setItem("solarscan-state-v2", JSON.stringify(v2));
    // v1 con cosas diferentes (no debería migrar porque v2 existe)
    const v1 = {
      schemaVersion: 1,
      calculations: {
        "v1-loser": {
          id: "v1-loser",
          name: "V1 perdedor",
          createdAt: now,
          updatedAt: now,
          input: sampleInput,
          output: sampleOutput,
        },
      },
    };
    window.localStorage.setItem("solarscan-state-v1", JSON.stringify(v1));

    const list = listCalculations();
    expect(list.map((c) => c.id)).toEqual(["v2-wins"]);
    expect(list.find((c) => c.id === "v1-loser")).toBeUndefined();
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
