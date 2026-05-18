/**
 * validation tests — Sprint I3.
 */
import { describe, expect, it } from "vitest";

import {
  hasBlockingErrors,
  validateAnnualKwh,
  validateAzimuth,
  validateCapacity,
  validateForm,
  validateMexicoBbox,
  validatePolygonArea,
  validateTilt,
} from "./validation";

describe("validatePolygonArea", () => {
  it("returns null for typical residential roof (50 m²)", () => {
    expect(validatePolygonArea(50)).toBeNull();
  });

  it("warns under 5 m²", () => {
    const r = validatePolygonArea(2);
    expect(r?.code).toBe("polygon_too_small");
    expect(r?.severity).toBe("warning");
  });

  it("warns over 50,000 m²", () => {
    const r = validatePolygonArea(60000);
    expect(r?.code).toBe("polygon_too_large");
  });

  it("errors on zero or negative", () => {
    const r = validatePolygonArea(0);
    expect(r?.severity).toBe("error");
  });
});

describe("validateCapacity", () => {
  it("OK for 5 kWp", () => {
    expect(validateCapacity(5)).toBeNull();
  });

  it("errors under 0.5", () => {
    expect(validateCapacity(0.2)?.severity).toBe("error");
  });

  it("warns over 50", () => {
    expect(validateCapacity(100)?.severity).toBe("warning");
  });

  it("errors on NaN", () => {
    expect(validateCapacity(NaN)?.code).toBe("capacity_nan");
  });
});

describe("validateTilt", () => {
  it("OK for 20°", () => {
    expect(validateTilt(20)).toBeNull();
  });

  it("errors outside 0-90", () => {
    expect(validateTilt(-5)?.severity).toBe("error");
    expect(validateTilt(120)?.severity).toBe("error");
  });
});

describe("validateAzimuth", () => {
  it("OK for 180°", () => {
    expect(validateAzimuth(180)).toBeNull();
  });

  it("errors outside 0-360", () => {
    expect(validateAzimuth(-1)?.severity).toBe("error");
    expect(validateAzimuth(400)?.severity).toBe("error");
  });
});

describe("validateAnnualKwh", () => {
  it("null when 0 (opcional)", () => {
    expect(validateAnnualKwh(0)).toBeNull();
  });

  it("OK for typical 4000 kWh", () => {
    expect(validateAnnualKwh(4000)).toBeNull();
  });

  it("warns under 600", () => {
    expect(validateAnnualKwh(300)?.code).toBe("annual_too_low");
  });

  it("warns over 100,000", () => {
    expect(validateAnnualKwh(150000)?.code).toBe("annual_too_high");
  });
});

describe("validateMexicoBbox", () => {
  it("OK for CDMX", () => {
    expect(validateMexicoBbox(19.43, -99.13)).toBeNull();
  });

  it("OK for Tijuana", () => {
    expect(validateMexicoBbox(32.5, -117.0)).toBeNull();
  });

  it("errors for Madrid (Spain)", () => {
    expect(validateMexicoBbox(40.4, -3.7)?.code).toBe("coords_outside_mx");
  });
});

describe("validateForm + hasBlockingErrors", () => {
  it("typical valid form has no issues", () => {
    const issues = validateForm({
      lat: 19.43,
      lon: -99.13,
      capacity_kw: 5,
      tilt_deg: 20,
      azimuth_deg: 180,
      annual_consumption_kwh: 4000,
    });
    expect(issues).toHaveLength(0);
    expect(hasBlockingErrors(issues)).toBe(false);
  });

  it("flags capacity error", () => {
    const issues = validateForm({
      lat: 19.43,
      lon: -99.13,
      capacity_kw: 0.1,
      tilt_deg: 20,
      azimuth_deg: 180,
    });
    expect(hasBlockingErrors(issues)).toBe(true);
  });

  it("warnings alone don't block", () => {
    const issues = validateForm({
      lat: 19.43,
      lon: -99.13,
      capacity_kw: 5,
      tilt_deg: 20,
      azimuth_deg: 180,
      annual_consumption_kwh: 300, // warning
    });
    expect(hasBlockingErrors(issues)).toBe(false);
    expect(issues).toHaveLength(1);
  });
});
