/**
 * insights — Sprint I5.
 *
 * Genera "Riesgos" y "Tips" accionables a partir del EstimateResponse y
 * el state del form. Heurísticas client-side, sin LLM, deterministic.
 *
 * Razón (Gemini cross-audit): los resultados dan números pero no
 * indican "ahora qué hago". Insights breves dan autoridad y dirección
 * sin agregar fricción al flujo.
 */
import type { EstimateResponse } from "@/lib/api";

export type Insight = {
  /** Stable key para React. */
  id: string;
  /** Severidad: risk (amber/warning) o tip (emerald/positive). */
  kind: "risk" | "tip";
  /** Texto corto accionable. */
  message: string;
};

export type InsightContext = {
  result: EstimateResponse;
  capacity_kw?: number;
  /** Si el usuario dibujó polígono, el kWp recomendado del techo. */
  areaRecommendedKwp?: number;
};

export function deriveInsights(ctx: InsightContext): {
  risks: Insight[];
  tips: Insight[];
} {
  const { result, capacity_kw, areaRecommendedKwp } = ctx;
  const risks: Insight[] = [];
  const tips: Insight[] = [];

  // === RIESGOS ===

  // Yield específico bajo (< 1400 kWh/kWp/año) — orientación o tilt subóptimo.
  // Rango MX típico: 1500-1900 kWh/kWp/año.
  if (result.pv.specific_yield_kwh_per_kw < 1400) {
    risks.push({
      id: "low_yield",
      kind: "risk",
      message:
        "Yield específico bajo. Revisa el azimut (idealmente 180° = sur) y la inclinación (≈ latitud − 5°).",
    });
  }

  // Capacity factor < 15% (mal rendimiento).
  if (result.pv.capacity_factor < 0.15) {
    risks.push({
      id: "low_cf",
      kind: "risk",
      message:
        "Factor de planta <15% — probable sombra parcial o muy mala orientación.",
    });
  }

  // Payback alto (> 10 años en el rango alto).
  if (result.payback && result.payback.payback_years_high > 10) {
    risks.push({
      id: "high_payback",
      kind: "risk",
      message:
        "Payback >10 años en el escenario alto. Verifica que tu tarifa CFE esté actualizada o explora ampliar el sistema.",
    });
  }

  // Inversión sin ahorro (no se ingresó tarifa).
  if (!result.economics.annual_savings_mxn) {
    risks.push({
      id: "no_savings_data",
      kind: "risk",
      message:
        "Sin tarifa CFE configurada, no podemos estimar el ahorro real. Sube tu recibo o selecciona la tarifa.",
    });
  }

  // === TIPS ===

  // Payback rápido (low < 5 años).
  if (result.payback && result.payback.payback_years_low < 5) {
    tips.push({
      id: "fast_payback",
      kind: "tip",
      message:
        "Payback <5 años — el sistema se paga muy rápido para tu caso. Excelente inversión.",
    });
  }

  // Tarifa DAC — solar es máximo aprovechamiento.
  if (result.economics.tariff_category === "DAC") {
    tips.push({
      id: "dac_tariff",
      kind: "tip",
      message:
        "Estás en tarifa DAC: cada kWh que generes con solar te ahorra el precio más alto de CFE.",
    });
  }

  // Techo permite más capacidad de la instalada.
  if (
    areaRecommendedKwp &&
    capacity_kw &&
    areaRecommendedKwp > capacity_kw * 1.25
  ) {
    const extra = Math.round((areaRecommendedKwp - capacity_kw) * 10) / 10;
    tips.push({
      id: "roof_has_room",
      kind: "tip",
      message: `Tu techo permite ~${extra} kWp adicionales. Considera simular un sistema más grande.`,
    });
  }

  // Yield específico excelente (>= 1700).
  if (result.pv.specific_yield_kwh_per_kw >= 1700) {
    tips.push({
      id: "excellent_yield",
      kind: "tip",
      message:
        "Yield específico excelente para México. Tu ubicación + orientación es óptima.",
    });
  }

  // IRR alto (>15%) si hay análisis financiero.
  if (
    result.financial?.irr_percent != null &&
    result.financial.irr_percent > 15
  ) {
    tips.push({
      id: "high_irr",
      kind: "tip",
      message: `IRR >${result.financial.irr_percent.toFixed(0)}% supera ampliamente CETES y la mayoría de inversiones líquidas.`,
    });
  }

  return { risks: risks.slice(0, 3), tips: tips.slice(0, 3) };
}
