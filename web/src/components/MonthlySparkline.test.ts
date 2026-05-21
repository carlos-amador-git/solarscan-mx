/**
 * Tests para MonthlySparkline — L3 (Sprint L) fallback sintético vs real.
 *
 * Validamos el helper `hasRealMonthlyKwh` que decide cuándo usar los datos
 * PVGIS hourly→monthly del backend vs el perfil sintético MX. La función
 * gobierna también el aria-label y la etiqueta visible en EstimatorForm.
 */
import { describe, expect, it } from "vitest";

import { deriveMonthlyKwh, hasRealMonthlyKwh } from "./MonthlySparkline";

describe("hasRealMonthlyKwh — L3 detección de datos reales", () => {
  it("null → false (fallback sintético)", () => {
    expect(hasRealMonthlyKwh(null)).toBe(false);
  });

  it("undefined → false", () => {
    expect(hasRealMonthlyKwh(undefined)).toBe(false);
  });

  it("array vacío → false", () => {
    expect(hasRealMonthlyKwh([])).toBe(false);
  });

  it("length != 12 → false", () => {
    expect(hasRealMonthlyKwh([1, 2, 3])).toBe(false);
    expect(hasRealMonthlyKwh(Array(11).fill(100))).toBe(false);
    expect(hasRealMonthlyKwh(Array(13).fill(100))).toBe(false);
  });

  it("12 valores positivos → true", () => {
    const monthly = [
      500, 480, 600, 580, 600, 520, 530, 520, 480, 500, 480, 470,
    ];
    expect(hasRealMonthlyKwh(monthly)).toBe(true);
  });

  it("12 valores con un cero → false (no defendible)", () => {
    const monthly = [500, 480, 600, 580, 0, 520, 530, 520, 480, 500, 480, 470];
    expect(hasRealMonthlyKwh(monthly)).toBe(false);
  });

  it("12 valores con un negativo → false", () => {
    const monthly = [
      500, 480, 600, 580, -10, 520, 530, 520, 480, 500, 480, 470,
    ];
    expect(hasRealMonthlyKwh(monthly)).toBe(false);
  });

  it("12 valores con NaN → false", () => {
    const monthly = [
      500, 480, 600, 580, NaN, 520, 530, 520, 480, 500, 480, 470,
    ];
    expect(hasRealMonthlyKwh(monthly)).toBe(false);
  });
});

describe("deriveMonthlyKwh — fallback sintético MX (sin cambios L3)", () => {
  it("devuelve 12 valores enteros", () => {
    const result = deriveMonthlyKwh(8000);
    expect(result).toHaveLength(12);
    expect(result.every((v) => Number.isInteger(v))).toBe(true);
  });

  it("suma del perfil sintético ≈ annual ±2%", () => {
    const annual = 8000;
    const result = deriveMonthlyKwh(annual);
    const sum = result.reduce((a, b) => a + b, 0);
    const diffPct = Math.abs(sum - annual) / annual;
    expect(diffPct).toBeLessThan(0.02);
  });

  it("perfil sintético MX tiene pico marzo-mayo (índice 2-4)", () => {
    const result = deriveMonthlyKwh(8000);
    const max = Math.max(...result);
    const maxIdx = result.indexOf(max);
    // Marzo=2, Abril=3, Mayo=4 (0-indexed)
    expect([2, 3, 4]).toContain(maxIdx);
  });
});
