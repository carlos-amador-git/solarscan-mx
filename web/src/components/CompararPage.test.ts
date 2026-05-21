/**
 * Tests para winnerByRangeOverlap — L2.5-D P1.1 fix cross-audit.
 *
 * Verifica que rangos de inversión que solapan estadísticamente NO declaren
 * un winner engañoso. Threshold: solape >20% del span de unión → tie.
 */
import { describe, expect, it } from "vitest";

import { winnerByRangeOverlap } from "./CompararPage";

describe("winnerByRangeOverlap — L2.5-D P1.1", () => {
  it("devuelve -1 si solo hay un rango válido", () => {
    expect(winnerByRangeOverlap([{ low: 50, high: 80 }], "lower")).toBe(-1);
  });

  it("devuelve -1 si todos son null", () => {
    expect(winnerByRangeOverlap([null, null, null], "lower")).toBe(-1);
  });

  it("CASO DEL AUDIT: [50k-80k] vs [60k-70k] solapan ~33% → tie", () => {
    const ranges = [
      { low: 50_000, high: 80_000 },
      { low: 60_000, high: 70_000 },
    ];
    expect(winnerByRangeOverlap(ranges, "lower")).toBe(-1);
  });

  it("rangos sin solape → winner real (lower direction)", () => {
    const ranges = [
      { low: 50_000, high: 60_000 },
      { low: 80_000, high: 90_000 },
    ];
    expect(winnerByRangeOverlap(ranges, "lower")).toBe(0); // A es más barato
  });

  it("rangos sin solape → winner real (higher direction)", () => {
    const ranges = [
      { low: 100, high: 200 }, // NPV bajo
      { low: 500, high: 700 }, // NPV alto
    ];
    expect(winnerByRangeOverlap(ranges, "higher")).toBe(1);
  });

  it("solape pequeño (<20%) → winner sigue válido", () => {
    // [50,55] vs [54,60]: overlap=1, union=10, ratio=0.1 < 0.2 → winner
    const ranges = [
      { low: 50, high: 55 },
      { low: 54, high: 60 },
    ];
    expect(winnerByRangeOverlap(ranges, "lower")).toBe(0);
  });

  it("solape grande (>20%) → tie", () => {
    // [50,60] vs [55,70]: overlap=5, union=20, ratio=0.25 > 0.2 → tie
    const ranges = [
      { low: 50, high: 60 },
      { low: 55, high: 70 },
    ];
    expect(winnerByRangeOverlap(ranges, "lower")).toBe(-1);
  });

  it("rangos idénticos → tie", () => {
    const ranges = [
      { low: 100, high: 200 },
      { low: 100, high: 200 },
    ];
    expect(winnerByRangeOverlap(ranges, "lower")).toBe(-1);
  });

  it("mezcla con null: ignora null, evalúa pares válidos", () => {
    const ranges = [
      null,
      { low: 50, high: 60 },
      { low: 80, high: 90 },
      null,
    ];
    // sorted lower: first=50, second=80. Index original de 50 es 1.
    expect(winnerByRangeOverlap(ranges, "lower")).toBe(1);
  });

  it("rango colapsado (low==high) sin solape → winner", () => {
    const ranges = [
      { low: 100, high: 100 },
      { low: 200, high: 200 },
    ];
    expect(winnerByRangeOverlap(ranges, "lower")).toBe(0);
  });

  // NP2.2 fix (Gemini re-audit): union=0 ya no propaga NaN silencioso.
  it("NP2.2 — dos rangos idénticos colapsados [0,0] vs [0,0] → tie inequívoco", () => {
    const ranges = [
      { low: 0, high: 0 },
      { low: 0, high: 0 },
    ];
    expect(winnerByRangeOverlap(ranges, "lower")).toBe(-1);
  });

  it("NP2.2 — dos puntos iguales [100,100] vs [100,100] → tie", () => {
    const ranges = [
      { low: 100, high: 100 },
      { low: 100, high: 100 },
    ];
    expect(winnerByRangeOverlap(ranges, "lower")).toBe(-1);
    expect(winnerByRangeOverlap(ranges, "higher")).toBe(-1);
  });

  it("tres rangos: dos similares + uno claro → tie (los 2 mejores solapan)", () => {
    const ranges = [
      { low: 50_000, high: 80_000 }, // best low=50
      { low: 60_000, high: 70_000 }, // second low=60
      { low: 200_000, high: 300_000 }, // peor
    ];
    // best & second solapan ~33% → tie
    expect(winnerByRangeOverlap(ranges, "lower")).toBe(-1);
  });
});
