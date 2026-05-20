/**
 * voiceExtract — Sprint K3 MVP + L2.5-A fix cross-audit (P0.1 + P1.3 + P2.3).
 *
 * Heurística regex sobre transcripción del Web Speech API. Sin LLM.
 *
 * Cambios L2.5-A vs Sprint K3 original:
 *  - P0.1: mxnMonthlyToAnnualKwh ahora usa tabla CFE 2024-2025 por tarifa.
 *    Antes: 0.5 MXN/kWh hardcoded para Tarifa 1 → sobreestimaba consumo
 *    100-200% (1000 MXN/mes ≡ 24,000 kWh anuales — ridículo).
 *    Ahora: precios marginales promedio billed por tarifa, derivados de
 *    publicaciones CFE/DOF 2024-2025. Defensibles ante BID con caveat
 *    de incertidumbre alta.
 *  - P1.3: cuando la regex captura kWh SIN unidad de tiempo, ya no se
 *    asume `n>1500=anual` (frágil — usuarios DAC en bimestres caen ahí).
 *    Devuelve `kwhAmbiguous` con candidate_units para que la UI pregunte.
 *  - P2.3: PDBT y GDMTH agregadas a VALID_TARIFFS y regex de detección.
 *
 * NOTA IMPORTANTE: la conversión MXN→kWh es una ESTIMACIÓN con incertidumbre
 * ±30-50% en residencial. El usuario debe confirmar con kWh real del recibo
 * cuando sea posible. La UI marca el campo como `confidence: "low"`.
 */

export type ExtractedVoiceField =
  | { kind: "annualKwh"; value: number }
  | { kind: "monthlyKwh"; value: number; annual: number }
  | { kind: "bimonthlyKwh"; value: number; annual: number }
  | {
      kind: "kwhAmbiguous";
      value: number;
      candidate_units: ReadonlyArray<"monthly" | "bimonthly" | "annual">;
    }
  | {
      kind: "monthlyMxn";
      value: number;
      estimatedKwh: number;
      tariffAssumed: string;
    }
  | { kind: "areaM2"; value: number; estimatedKwp: number }
  | { kind: "tariff"; code: string };

export type VoiceExtraction = {
  fields: ExtractedVoiceField[];
  raw: string;
};

/**
 * Precios CFE 2024-2025 promedio billed (MXN/kWh).
 *
 * Tarifa 1, 1A-1F: residencial subsidiada — escalonada por bloques (básico,
 * intermedio bajo, intermedio alto, excedente). Usamos el promedio billed
 * para un hogar típico (250-350 kWh/mes) que incluye los 4 bloques.
 *
 * DAC: "Doméstico Alto Consumo" — tarifa única sin subsidio cuando promedio
 * móvil 12 meses excede el límite de su zona (250 kWh/mes en zona templada
 * Tarifa 1; mayor en zonas cálidas).
 *
 * PDBT: "Pequeña Demanda Baja Tensión" — comercio/oficina hasta 25 kW.
 * GDMTH: "Gran Demanda Media Tensión Horaria" — promedio energía sin
 * considerar demanda en kW (la demanda se factura aparte).
 *
 * Fuente: tarifas CFE publicadas en sitio oficial (cfe.mx) y DOF 2024-2025.
 * Estos valores son ESTIMATIVOS y deben revisarse anualmente — los cambios
 * por DOF son frecuentes (típicamente Q1 cada año, ajustes mensuales en GD*).
 *
 * El nivel de incertidumbre de esta heurística está documentado como ±30-50%
 * en residencial y ±15-25% en comercial. La UI debe etiquetar
 * estimaciones MXN→kWh como `confidence: "low"`.
 */
export const CFE_PRICE_PER_KWH: Record<string, number> = {
  "1": 1.4,
  "1A": 1.3,
  "1B": 1.1,
  "1C": 0.95,
  "1D": 0.85,
  "1E": 0.75,
  "1F": 0.65,
  DAC: 5.5,
  PDBT: 4.2,
  GDMTH: 3.5,
};

/**
 * Convierte un pago mensual MXN a kWh anuales estimados usando la tabla CFE.
 *
 * @param mxnMonthly  pago en MXN al mes
 * @param tariff      tarifa detectada (`null` si no se sabe — se infiere)
 * @returns           kWh anuales redondeados, o `null` si la inferencia
 *                    es inviable (mxnMonthly absurdo).
 *
 * Inferencia cuando tariff=null:
 *  - Si mxnMonthly > 1500 → asume DAC (recibos así de altos casi siempre
 *    están en DAC porque el subsidio se pierde >250 kWh/mes promedio anual).
 *  - Sino → asume Tarifa 1 (la más común en MX residencial subsidiada).
 *
 * Esta inferencia es heurística — siempre preferible que el usuario diga
 * su tarifa o escriba el kWh real del recibo.
 */
export function mxnMonthlyToAnnualKwh(
  mxnMonthly: number,
  tariff: string | null,
): { annual: number; tariffAssumed: string } | null {
  if (!Number.isFinite(mxnMonthly) || mxnMonthly < 50) return null;

  const effectiveTariff =
    tariff != null && CFE_PRICE_PER_KWH[tariff] != null
      ? tariff
      : mxnMonthly > 1500
        ? "DAC"
        : "1";

  const pricePerKwh = CFE_PRICE_PER_KWH[effectiveTariff];
  if (!pricePerKwh) return null;

  const monthlyKwh = mxnMonthly / pricePerKwh;
  const annual = Math.round(monthlyKwh * 12);

  if (annual < 200 || annual > 200_000) return null;

  return { annual, tariffAssumed: effectiveTariff };
}

function parseNumberWord(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase();
  const digit = cleaned.match(/^([\d.,]+)$/);
  if (digit) return parseFloat(digit[1].replace(/,/g, ""));

  const milMatch = cleaned.match(/^(\d+(?:[.,]\d+)?)\s*(mil|thousand|k)$/);
  if (milMatch) return parseFloat(milMatch[1].replace(/,/g, ".")) * 1000;
  return null;
}

export const VALID_TARIFFS = [
  "1",
  "1A",
  "1B",
  "1C",
  "1D",
  "1E",
  "1F",
  "DAC",
  "PDBT",
  "GDMTH",
] as const;

export function extractFromTranscript(text: string): VoiceExtraction {
  const fields: ExtractedVoiceField[] = [];
  const raw = text;
  const lower = text.toLowerCase();

  const hasDac = /\bdac\b/i.test(text);

  const tariffMatch = lower.match(
    /\btarif[ao]\s*(1[a-f]?|dac|pdbt|gdmth)\b|\b(?:soy|estoy en)\s+(dac|pdbt|gdmth)\b|\b(dac|pdbt|gdmth)\s+(?:tarifa|cfe)/i,
  );
  let detectedTariff: string | null = null;
  if (tariffMatch) {
    const code = (
      tariffMatch[1] ??
      tariffMatch[2] ??
      tariffMatch[3]
    ).toUpperCase();
    if (VALID_TARIFFS.includes(code as (typeof VALID_TARIFFS)[number])) {
      detectedTariff = code;
      fields.push({ kind: "tariff", code });
    }
  } else if (hasDac) {
    detectedTariff = "DAC";
    fields.push({ kind: "tariff", code: "DAC" });
  }

  const kwhMatches = Array.from(
    text.matchAll(
      /(\d+(?:[.,]\d+)?\s*(?:mil|thousand|k)?)\s*(?:kw\s*h|kwh|kw-h|kilow?atts?\s*hora?s?)\b\s*(anual(?:es)?|al\s+a[ñn]o|year(?:ly)?|mensual(?:es)?|al\s+mes|monthly|por\s+mes|bimestral(?:es)?|cada\s+dos\s+meses)?/gi,
    ),
  );
  for (const km of kwhMatches) {
    const n = parseNumberWord(km[1]);
    if (n == null || n <= 0) continue;
    const scaleStr = (km[2] ?? "").toLowerCase();
    if (/anual|a[ñn]o|year/.test(scaleStr)) {
      fields.push({ kind: "annualKwh", value: Math.round(n) });
    } else if (/bimestral|dos meses/.test(scaleStr)) {
      fields.push({
        kind: "bimonthlyKwh",
        value: Math.round(n),
        annual: Math.round(n * 6),
      });
    } else if (/mensual|mes|monthly/.test(scaleStr)) {
      fields.push({
        kind: "monthlyKwh",
        value: Math.round(n),
        annual: Math.round(n * 12),
      });
    } else {
      // P1.3 FIX: ya no asumimos `n>1500=anual` — frágil y peligroso para
      // usuarios DAC en bimestres (1600 kWh bimestral es realista). Devolvemos
      // un campo ambiguo con candidatos plausibles y dejamos que la UI pregunte.
      const candidates: ReadonlyArray<"monthly" | "bimonthly" | "annual"> =
        n < 50
          ? (["monthly", "bimonthly"] as const)
          : n < 2000
            ? (["monthly", "bimonthly", "annual"] as const)
            : n < 12000
              ? (["bimonthly", "annual"] as const)
              : (["annual"] as const);
      fields.push({
        kind: "kwhAmbiguous",
        value: Math.round(n),
        candidate_units: candidates,
      });
    }
  }

  const mxnMatches = Array.from(
    text.matchAll(
      /(?:pago|gasto|cuesta|\$|mxn)\s*(\d+(?:[.,]\d+)?\s*(?:mil|thousand|k)?)\s*(?:pesos|mxn|\$)?(?:\s+(?:al\s+mes|mensual(?:es)?|por\s+mes|a\s+la\s+mes|monthly|cada\s+mes))?/gi,
    ),
  );
  for (const mm of mxnMatches) {
    const n = parseNumberWord(mm[1]);
    if (n == null || n < 100) continue;
    const conv = mxnMonthlyToAnnualKwh(n, detectedTariff);
    if (conv != null) {
      fields.push({
        kind: "monthlyMxn",
        value: n,
        estimatedKwh: conv.annual,
        tariffAssumed: conv.tariffAssumed,
      });
    }
  }

  const areaMatches = Array.from(
    text.matchAll(
      /(\d+(?:[.,]\d+)?)\s*(?:m2|m²|metros?\s+cuadrados?|square\s+meters?|sq\s*m)\b/gi,
    ),
  );
  for (const am of areaMatches) {
    const n = parseNumberWord(am[1]);
    if (n == null || n <= 0 || n > 1000) continue;
    const kwp = Math.round((n / 6) * 10) / 10;
    fields.push({ kind: "areaM2", value: Math.round(n), estimatedKwp: kwp });
  }

  const seen = new Set<string>();
  const unique = fields.filter((f) => {
    if (seen.has(f.kind)) return false;
    seen.add(f.kind);
    return true;
  });

  return { fields: unique, raw };
}

/**
 * Resuelve la mejor estimación de kWh anual entre todas las señales.
 * Prioridad: annualKwh > bimonthlyKwh > monthlyKwh > monthlyMxn.
 *
 * IMPORTANTE: si solo hay `kwhAmbiguous` sin resolver, devuelve null —
 * la UI DEBE pedir al usuario que confirme la unidad antes de aplicar.
 */
export function pickAnnualKwh(fields: ExtractedVoiceField[]): number | null {
  for (const f of fields) if (f.kind === "annualKwh") return f.value;
  for (const f of fields) if (f.kind === "bimonthlyKwh") return f.annual;
  for (const f of fields) if (f.kind === "monthlyKwh") return f.annual;
  for (const f of fields) if (f.kind === "monthlyMxn") return f.estimatedKwh;
  return null;
}

export function pickTariff(fields: ExtractedVoiceField[]): string | null {
  for (const f of fields) if (f.kind === "tariff") return f.code;
  return null;
}

export function pickAreaM2(
  fields: ExtractedVoiceField[],
): { area_m2: number; kwp: number } | null {
  for (const f of fields)
    if (f.kind === "areaM2") return { area_m2: f.value, kwp: f.estimatedKwp };
  return null;
}

/**
 * Resuelve un campo ambiguo (kwhAmbiguous) a la unidad elegida por el usuario.
 * Devuelve un campo concreto (monthlyKwh / bimonthlyKwh / annualKwh) que puede
 * reemplazar al ambiguo en la lista antes de calcular pickAnnualKwh.
 */
export function resolveAmbiguousKwh(
  value: number,
  unit: "monthly" | "bimonthly" | "annual",
): ExtractedVoiceField {
  switch (unit) {
    case "annual":
      return { kind: "annualKwh", value };
    case "monthly":
      return { kind: "monthlyKwh", value, annual: value * 12 };
    case "bimonthly":
      return { kind: "bimonthlyKwh", value, annual: value * 6 };
  }
}

/**
 * Devuelve true si hay al menos un campo kwhAmbiguous sin resolver — la UI
 * debe bloquear "Aplicar" hasta que el usuario elija la unidad.
 */
export function hasUnresolvedAmbiguity(
  fields: ExtractedVoiceField[],
): boolean {
  return fields.some((f) => f.kind === "kwhAmbiguous");
}
