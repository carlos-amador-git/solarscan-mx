/**
 * solarArea — helpers Sprint G3.
 *
 * Convierte área de techo dibujada a recomendación de capacidad fotovoltaica.
 *
 * Supuestos:
 *   - Panel 400Wp moderno tiene ≈ 1.95 m² (1.755 × 1.115 m, dimensiones
 *     comunes de fabricantes Tier-1 2024-2025: Jinko Tiger Neo, LONGi Hi-MO).
 *   - Densidad efectiva con espacios entre paneles: ≈ 6 m²/kWp.
 *     (1 kWp = 2.5 paneles × 1.95 m² = 4.9 m² + 22% overhead = ~6 m².)
 *   - Esto es heurística MVP. Un instalador profesional considera además
 *     orientación, obstáculos, sombras y pasillo de mantenimiento.
 *
 * Documentación de la heurística — visible al usuario en UI para no
 * inducir falsa precisión.
 */

export const PANEL_M2 = 1.95;
export const PANEL_WP = 400;
export const M2_PER_KWP = 6.0; // densidad efectiva incluyendo separaciones

export type SolarAreaRecommendation = {
  area_m2: number;
  area_m2_rounded: number;
  panels_recommended: number;
  capacity_kwp: number;
  capacity_kwp_rounded: number;
};

export function recommendFromArea(area_m2: number): SolarAreaRecommendation {
  const capacity_kwp_raw = area_m2 / M2_PER_KWP;
  // Redondea a 0.5 kWp para reflejar incrementos físicos del sistema
  // (un panel adicional = 0.4 kWp, dos paneles = 0.8 kWp). 0.5 kWp es
  // un compromiso razonable que no induce sobre-precisión.
  const capacity_kwp_rounded = Math.max(0.5, Math.round(capacity_kwp_raw * 2) / 2);
  const panels_recommended = Math.max(1, Math.round((capacity_kwp_rounded * 1000) / PANEL_WP));
  return {
    area_m2,
    area_m2_rounded: Math.round(area_m2),
    panels_recommended,
    capacity_kwp: capacity_kwp_raw,
    capacity_kwp_rounded,
  };
}
