/**
 * validation — Sprint I3.
 *
 * Reglas de validación dura para frenar valores absurdos antes del
 * submit. Filosofía: avisar in-context con toast/aria-invalid, NO
 * dejar el motor pvlib procesar basura ("garbage in, garbage out"
 * que Gemini cross-audit clasificó como gap crítico del Sprint H).
 *
 * Cada función retorna `null` si OK, o un objeto con `code` + mensaje
 * i18n-friendly. El consumidor decide cómo renderizar (toast, badge,
 * aria-invalid, etc.).
 */

export type ValidationIssue = {
  code: string;
  message: string;
  severity: "error" | "warning";
};

const MX_BBOX = {
  latMin: 14.5,
  latMax: 32.7,
  lonMin: -118.4,
  lonMax: -86.7,
} as const;

/** True si (lat, lon) cae dentro de México continental. */
export function validateLatLon(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= MX_BBOX.latMin &&
    lat <= MX_BBOX.latMax &&
    lon >= MX_BBOX.lonMin &&
    lon <= MX_BBOX.lonMax
  );
}

/** Polígono dibujado: rango razonable para techos residenciales y comerciales. */
export function validatePolygonArea(area_m2: number): ValidationIssue | null {
  if (!Number.isFinite(area_m2) || area_m2 <= 0) {
    return {
      code: "polygon_invalid",
      message: "El polígono dibujado no es válido. Vuelve a dibujarlo.",
      severity: "error",
    };
  }
  if (area_m2 < 5) {
    return {
      code: "polygon_too_small",
      message:
        "Polígono <5 m². Demasiado pequeño para un techo real — verifica el zoom del mapa.",
      severity: "warning",
    };
  }
  if (area_m2 > 50000) {
    return {
      code: "polygon_too_large",
      message:
        "Polígono >5 hectáreas. Esto excede techos residenciales y comerciales típicos — quizá dibujaste una manzana completa.",
      severity: "warning",
    };
  }
  return null;
}

/** Capacidad instalada (kWp). Residencial típico 1-15 kWp; comercial <50 kWp. */
export function validateCapacity(kwp: number): ValidationIssue | null {
  if (!Number.isFinite(kwp)) {
    return {
      code: "capacity_nan",
      message: "Capacidad debe ser un número.",
      severity: "error",
    };
  }
  if (kwp < 0.5) {
    return {
      code: "capacity_too_low",
      message:
        "Capacidad <0.5 kWp. Mínimo razonable para un sistema autoconsumo.",
      severity: "error",
    };
  }
  if (kwp > 50) {
    return {
      code: "capacity_too_high",
      message:
        "Capacidad >50 kWp. Para sistemas comerciales/industriales contacta a un instalador.",
      severity: "warning",
    };
  }
  return null;
}

/** Inclinación del panel (°). 0=horizontal, 90=vertical. */
export function validateTilt(deg: number): ValidationIssue | null {
  if (!Number.isFinite(deg) || deg < 0 || deg > 90) {
    return {
      code: "tilt_out_of_range",
      message: "Inclinación debe estar entre 0° y 90°.",
      severity: "error",
    };
  }
  return null;
}

/** Azimut desde Norte (°). 0=Norte, 90=Este, 180=Sur (óptimo MX), 270=Oeste. */
export function validateAzimuth(deg: number): ValidationIssue | null {
  if (!Number.isFinite(deg) || deg < 0 || deg > 360) {
    return {
      code: "azimuth_out_of_range",
      message: "Acimut debe estar entre 0° y 360°.",
      severity: "error",
    };
  }
  return null;
}

/** Consumo anual CFE (kWh/año). Casa típica MX: 1500-12000 kWh/año. */
export function validateAnnualKwh(kwh: number): ValidationIssue | null {
  if (!Number.isFinite(kwh) || kwh === 0) return null; // opcional, vacío OK
  if (kwh < 600) {
    return {
      code: "annual_too_low",
      message:
        "Consumo anual <600 kWh es muy bajo (≈50 kWh/mes). Verifica el dato.",
      severity: "warning",
    };
  }
  if (kwh > 100000) {
    return {
      code: "annual_too_high",
      message:
        "Consumo anual >100,000 kWh es industrial. Verifica el dato (¿confundiste mes vs año?).",
      severity: "warning",
    };
  }
  return null;
}

/** Coordenadas dentro del bbox México continental. */
export function validateMexicoBbox(
  lat: number,
  lon: number,
): ValidationIssue | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return {
      code: "coords_invalid",
      message: "Latitud/longitud inválidas.",
      severity: "error",
    };
  }
  if (
    lat < MX_BBOX.latMin ||
    lat > MX_BBOX.latMax ||
    lon < MX_BBOX.lonMin ||
    lon > MX_BBOX.lonMax
  ) {
    return {
      code: "coords_outside_mx",
      message:
        "Coordenadas fuera del territorio mexicano. Usa la búsqueda de localidad.",
      severity: "error",
    };
  }
  return null;
}

/** Valida todo el form de una. Devuelve la lista de issues encontrados. */
export function validateForm(input: {
  lat: number;
  lon: number;
  capacity_kw: number;
  tilt_deg: number;
  azimuth_deg: number;
  annual_consumption_kwh?: number;
}): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const fns = [
    validateMexicoBbox(input.lat, input.lon),
    validateCapacity(input.capacity_kw),
    validateTilt(input.tilt_deg),
    validateAzimuth(input.azimuth_deg),
    input.annual_consumption_kwh != null
      ? validateAnnualKwh(input.annual_consumption_kwh)
      : null,
  ];
  for (const issue of fns) {
    if (issue) issues.push(issue);
  }
  return issues;
}

/** ¿Hay al menos un error (no warnings)? */
export function hasBlockingErrors(issues: ValidationIssue[]): boolean {
  return issues.some((i) => i.severity === "error");
}
