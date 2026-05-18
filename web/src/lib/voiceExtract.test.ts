import { describe, expect, it } from "vitest";

import {
  extractFromTranscript,
  pickAnnualKwh,
  pickAreaM2,
  pickTariff,
} from "./voiceExtract";

describe("extractFromTranscript", () => {
  it("returns empty fields for unrelated text", () => {
    const r = extractFromTranscript("hola que tal el clima");
    expect(r.fields).toEqual([]);
  });

  it("captures annual kWh explicit", () => {
    const r = extractFromTranscript("consumo 5000 kwh anuales");
    const kwh = pickAnnualKwh(r.fields);
    expect(kwh).toBe(5000);
  });

  it("captures monthly kWh and projects to annual", () => {
    const r = extractFromTranscript("uso 300 kwh al mes");
    const kwh = pickAnnualKwh(r.fields);
    expect(kwh).toBe(3600);
  });

  it("captures bimonthly kWh and projects to annual", () => {
    const r = extractFromTranscript("500 kwh bimestrales");
    expect(pickAnnualKwh(r.fields)).toBe(3000);
  });

  it("captures pesos al mes and converts via tarifa 1", () => {
    const r = extractFromTranscript("pago 500 pesos al mes");
    const kwh = pickAnnualKwh(r.fields);
    // 500 / 0.5 = 1000 mensual -> 12000 anual
    expect(kwh).toBe(12000);
  });

  it("captures area m² and estimates kWp", () => {
    const r = extractFromTranscript("mi techo es de 30 metros cuadrados");
    const area = pickAreaM2(r.fields);
    expect(area).toEqual({ area_m2: 30, kwp: 5 });
  });

  it("captures DAC tariff implicitly", () => {
    const r = extractFromTranscript("soy DAC y pago 3000 pesos");
    expect(pickTariff(r.fields)).toBe("DAC");
  });

  it("captures explicit tariff 1B", () => {
    const r = extractFromTranscript("estoy en tarifa 1B en Monterrey");
    expect(pickTariff(r.fields)).toBe("1B");
  });

  it("treats numbers >1500 with kWh as annual when scale absent", () => {
    const r = extractFromTranscript("consumo 7000 kwh");
    expect(pickAnnualKwh(r.fields)).toBe(7000);
  });

  it("deduplicates same kind across multiple matches", () => {
    const r = extractFromTranscript(
      "consumo 5000 kwh anuales y también 5500 kwh anuales",
    );
    const annualFields = r.fields.filter((f) => f.kind === "annualKwh");
    expect(annualFields.length).toBe(1);
  });
});
