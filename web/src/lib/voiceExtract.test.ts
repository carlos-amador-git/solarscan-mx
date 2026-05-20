import { describe, expect, it } from "vitest";

import {
  CFE_PRICE_PER_KWH,
  extractFromTranscript,
  hasUnresolvedAmbiguity,
  mxnMonthlyToAnnualKwh,
  pickAnnualKwh,
  pickAreaM2,
  pickTariff,
  resolveAmbiguousKwh,
  VALID_TARIFFS,
} from "./voiceExtract";

describe("extractFromTranscript — extracción base", () => {
  it("returns empty fields for unrelated text", () => {
    const r = extractFromTranscript("hola que tal el clima");
    expect(r.fields).toEqual([]);
  });

  it("captures annual kWh explicit", () => {
    const r = extractFromTranscript("consumo 5000 kwh anuales");
    expect(pickAnnualKwh(r.fields)).toBe(5000);
  });

  it("captures monthly kWh and projects to annual", () => {
    const r = extractFromTranscript("uso 300 kwh al mes");
    expect(pickAnnualKwh(r.fields)).toBe(3600);
  });

  it("captures bimonthly kWh and projects to annual", () => {
    const r = extractFromTranscript("500 kwh bimestrales");
    expect(pickAnnualKwh(r.fields)).toBe(3000);
  });

  it("captures area m² and estimates kWp", () => {
    const r = extractFromTranscript("mi techo es de 30 metros cuadrados");
    expect(pickAreaM2(r.fields)).toEqual({ area_m2: 30, kwp: 5 });
  });

  it("captures explicit tariff 1B", () => {
    const r = extractFromTranscript("estoy en tarifa 1B en Monterrey");
    expect(pickTariff(r.fields)).toBe("1B");
  });

  it("deduplicates same kind across multiple matches", () => {
    const r = extractFromTranscript(
      "consumo 5000 kwh anuales y también 5500 kwh anuales",
    );
    const annualFields = r.fields.filter((f) => f.kind === "annualKwh");
    expect(annualFields.length).toBe(1);
  });
});

describe("P0.1 — mxnMonthlyToAnnualKwh con tabla CFE real (regresión)", () => {
  // Sanity: la tabla debe estar poblada con todas las tarifas válidas.
  it("CFE_PRICE_PER_KWH cubre todas las tarifas válidas (excepto subsidiadas opcionales)", () => {
    for (const tariff of ["1", "1A", "1B", "1C", "1D", "1E", "1F", "DAC", "PDBT", "GDMTH"]) {
      expect(CFE_PRICE_PER_KWH[tariff]).toBeGreaterThan(0);
    }
  });

  // Casos parametrizados con valores realistas vs el bug original (0.5/4.5).
  const cases: Array<[number, string | null, number, number]> = [
    // [mxnMonthly, tariff, minExpectedAnnual, maxExpectedAnnual]
    [500, "1", 4000, 5000], // 500/1.40 ≈ 357/mes → ~4286/año
    [1000, "1", 8000, 10000], // 1000/1.40 ≈ 714/mes → ~8571/año
    [2000, null, 4000, 5000], // null + 2000>1500 → DAC asumido → 2000/5.5 ≈ 364/mes → 4364/año
    [3000, "DAC", 6000, 7500], // 3000/5.50 ≈ 545/mes → ~6545/año
    [5000, "DAC", 10_000, 12_000], // 5000/5.50 ≈ 909/mes → ~10,909/año
    [800, null, 6000, 8000], // null + <1500 → Tarifa 1 default
    [2500, null, 4500, 6000], // null + >1500 → DAC asumido
    [4000, "PDBT", 10_000, 13_000], // 4000/4.20 ≈ 952/mes → ~11,428/año
    [10_000, "GDMTH", 30_000, 40_000], // 10k/3.50 ≈ 2857/mes → ~34,286/año
  ];

  for (const [mxn, tariff, lo, hi] of cases) {
    it(`MXN ${mxn}/mes tarifa ${tariff ?? "auto"} → entre ${lo} y ${hi} kWh/año`, () => {
      const r = mxnMonthlyToAnnualKwh(mxn, tariff);
      expect(r).not.toBeNull();
      expect(r!.annual).toBeGreaterThanOrEqual(lo);
      expect(r!.annual).toBeLessThanOrEqual(hi);
    });
  }

  it("REGRESIÓN: 1000 MXN/mes Tarifa 1 ya no devuelve 24,000 kWh anuales (era el bug)", () => {
    const r = mxnMonthlyToAnnualKwh(1000, "1");
    expect(r!.annual).toBeLessThan(15_000);
  });

  it("REGRESIÓN: 3000 MXN/mes DAC ya no devuelve 8000 kWh (era el bug)", () => {
    const r = mxnMonthlyToAnnualKwh(3000, "DAC");
    expect(r!.annual).toBeGreaterThan(5500);
    expect(r!.annual).toBeLessThan(7500);
  });

  it("rechaza valores absurdamente bajos (<50 MXN)", () => {
    expect(mxnMonthlyToAnnualKwh(10, null)).toBeNull();
  });

  it("rechaza tarifa desconocida cayendo en default Tarifa 1 / DAC", () => {
    const r1 = mxnMonthlyToAnnualKwh(1000, "INVENTADO");
    expect(r1).not.toBeNull();
    // Default es Tarifa 1 porque 1000 < 1500.
    expect(r1!.tariffAssumed).toBe("1");
  });

  it("captura pesos al mes y convierte vía Tarifa 1 (rango realista)", () => {
    const r = extractFromTranscript("pago 500 pesos al mes");
    const kwh = pickAnnualKwh(r.fields);
    expect(kwh).toBeGreaterThan(3500);
    expect(kwh).toBeLessThan(5500);
  });

  it("captura DAC + pesos y usa DAC (no inferencia ciega)", () => {
    const r = extractFromTranscript("soy DAC y pago 3000 pesos");
    expect(pickTariff(r.fields)).toBe("DAC");
    const kwh = pickAnnualKwh(r.fields);
    expect(kwh).toBeGreaterThan(5500);
    expect(kwh).toBeLessThan(7500);
  });

  it("monthlyMxn expone tariffAssumed para que la UI lo muestre", () => {
    const r = extractFromTranscript("pago 1000 pesos al mes");
    const mxn = r.fields.find((f) => f.kind === "monthlyMxn");
    expect(mxn).toBeDefined();
    if (mxn?.kind === "monthlyMxn") {
      expect(mxn.tariffAssumed).toBe("1");
    }
  });
});

describe("P1.3 — Ambigüedad explícita (no asume >1500=anual)", () => {
  it("captura kWh SIN unidad como kwhAmbiguous, no annualKwh", () => {
    const r = extractFromTranscript("consumo 7000 kwh");
    const annualFields = r.fields.filter((f) => f.kind === "annualKwh");
    expect(annualFields).toHaveLength(0);
    const ambig = r.fields.find((f) => f.kind === "kwhAmbiguous");
    expect(ambig).toBeDefined();
    if (ambig?.kind === "kwhAmbiguous") {
      expect(ambig.value).toBe(7000);
    }
  });

  it("1600 kwh sin unidad ofrece bimestral y anual como candidatos", () => {
    // ANTES: el bug clasificaba 1600 como anual → sistema 4× más chico para
    // un usuario DAC en bimestres con 1600 kWh bimestrales reales.
    const r = extractFromTranscript("consumo 1600 kwh");
    const ambig = r.fields.find((f) => f.kind === "kwhAmbiguous");
    expect(ambig).toBeDefined();
    if (ambig?.kind === "kwhAmbiguous") {
      expect(ambig.candidate_units).toContain("bimonthly");
      expect(ambig.candidate_units).toContain("annual");
    }
  });

  it("500 kwh sin unidad ofrece mensual / bimestral / anual", () => {
    const r = extractFromTranscript("uso 500 kwh");
    const ambig = r.fields.find((f) => f.kind === "kwhAmbiguous");
    expect(ambig).toBeDefined();
    if (ambig?.kind === "kwhAmbiguous") {
      expect(ambig.candidate_units).toEqual(["monthly", "bimonthly", "annual"]);
    }
  });

  it("hasUnresolvedAmbiguity detecta el flag", () => {
    const r = extractFromTranscript("consumo 1000 kwh");
    expect(hasUnresolvedAmbiguity(r.fields)).toBe(true);
  });

  it("pickAnnualKwh devuelve null si SOLO hay ambiguo sin resolver", () => {
    const r = extractFromTranscript("consumo 1000 kwh");
    expect(pickAnnualKwh(r.fields)).toBeNull();
  });

  it("resolveAmbiguousKwh transforma a annualKwh", () => {
    const f = resolveAmbiguousKwh(1600, "annual");
    expect(f).toEqual({ kind: "annualKwh", value: 1600 });
  });

  it("resolveAmbiguousKwh transforma a bimonthlyKwh con proyección anual", () => {
    const f = resolveAmbiguousKwh(1600, "bimonthly");
    expect(f).toEqual({ kind: "bimonthlyKwh", value: 1600, annual: 9600 });
  });

  it("resolveAmbiguousKwh transforma a monthlyKwh con proyección anual", () => {
    const f = resolveAmbiguousKwh(500, "monthly");
    expect(f).toEqual({ kind: "monthlyKwh", value: 500, annual: 6000 });
  });

  it("explicito 'anuales' NO genera ambigüedad", () => {
    const r = extractFromTranscript("consumo 7000 kwh anuales");
    expect(hasUnresolvedAmbiguity(r.fields)).toBe(false);
    expect(pickAnnualKwh(r.fields)).toBe(7000);
  });
});

describe("P2.3 — PDBT y GDMTH soportadas", () => {
  it("VALID_TARIFFS incluye PDBT y GDMTH", () => {
    expect(VALID_TARIFFS).toContain("PDBT");
    expect(VALID_TARIFFS).toContain("GDMTH");
  });

  it("detecta tarifa PDBT explícita", () => {
    const r = extractFromTranscript("estoy en tarifa PDBT para mi negocio");
    expect(pickTariff(r.fields)).toBe("PDBT");
  });

  it("detecta tarifa GDMTH explícita", () => {
    const r = extractFromTranscript("tengo tarifa GDMTH");
    expect(pickTariff(r.fields)).toBe("GDMTH");
  });

  it("detecta PDBT vía 'soy PDBT'", () => {
    const r = extractFromTranscript("soy PDBT y pago 4000 pesos al mes");
    expect(pickTariff(r.fields)).toBe("PDBT");
  });
});

describe("Tarifa DAC implícita", () => {
  it("captura DAC implícitamente por mención", () => {
    const r = extractFromTranscript("soy DAC y pago 3000 pesos");
    expect(pickTariff(r.fields)).toBe("DAC");
  });
});
