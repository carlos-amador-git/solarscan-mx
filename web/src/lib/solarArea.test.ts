import { describe, expect, it } from "vitest";

import { M2_PER_KWP, PANEL_M2, recommendFromArea } from "./solarArea";

describe("recommendFromArea", () => {
  it("área de 30 m² recomienda ≈ 5 kWp", () => {
    const r = recommendFromArea(30);
    expect(r.area_m2_rounded).toBe(30);
    // 30 / 6 = 5.0
    expect(r.capacity_kwp_rounded).toBe(5);
    // 5 kWp / 0.4 kWp/panel = 12-13 paneles
    expect(r.panels_recommended).toBeGreaterThanOrEqual(12);
    expect(r.panels_recommended).toBeLessThanOrEqual(13);
  });

  it("área pequeña (3 m²) no devuelve 0 — mínimo 0.5 kWp y 1 panel", () => {
    const r = recommendFromArea(3);
    expect(r.capacity_kwp_rounded).toBeGreaterThanOrEqual(0.5);
    expect(r.panels_recommended).toBeGreaterThanOrEqual(1);
  });

  it("redondeo a 0.5 kWp (capacidad rounded * 2 es entero)", () => {
    for (const m2 of [10, 20, 35, 60, 100, 250]) {
      const r = recommendFromArea(m2);
      expect((r.capacity_kwp_rounded * 2) % 1).toBe(0);
    }
  });

  it("constantes documentadas coherentes (panel 1.95 m² → 6 m²/kWp con overhead)", () => {
    expect(PANEL_M2).toBeCloseTo(1.95);
    // Densidad: 6 m²/kWp ≈ 2.5 paneles × 1.95 m² + 22% overhead
    expect(M2_PER_KWP).toBeGreaterThan(5);
    expect(M2_PER_KWP).toBeLessThan(7);
  });
});
