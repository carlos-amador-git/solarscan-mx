/**
 * voiceExtract — Sprint K3 MVP.
 *
 * Heurística regex sobre transcripción del Web Speech API. Sin LLM: el MVP
 * extrae 3 señales discretas:
 *
 *  1. Consumo en kWh (anual, mensual, bimestral).
 *  2. Pago mensual en MXN -> conversión a kWh anual estimado (heurística
 *     conservadora: $1 = 0.2 kWh @ tarifa 1, ajustable si se detecta DAC).
 *  3. Área de techo en m².
 *  4. Tarifa CFE (1, 1A, 1B, 1C, 1D, 1E, 1F, DAC) por mención explícita.
 *
 * No persistimos; el caller (VoiceCapture) decide aplicar al form. Si el
 * usuario quiere LLM mejor, futura iteración cambia el backend pero la API
 * del extract se mantiene estable.
 */

export type ExtractedVoiceField =
  | { kind: "annualKwh"; value: number }
  | { kind: "monthlyKwh"; value: number; annual: number }
  | { kind: "bimonthlyKwh"; value: number; annual: number }
  | { kind: "monthlyMxn"; value: number; estimatedKwh: number }
  | { kind: "areaM2"; value: number; estimatedKwp: number }
  | { kind: "tariff"; code: string };

export type VoiceExtraction = {
  fields: ExtractedVoiceField[];
  raw: string;
};

function mxnMonthlyToAnnualKwh(mxnMonthly: number, hasDac: boolean): number {
  const pricePerKwh = hasDac || mxnMonthly > 2500 ? 4.5 : 0.5;
  const monthlyKwh = mxnMonthly / pricePerKwh;
  return Math.round(monthlyKwh * 12);
}

function parseNumberWord(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase();
  const digit = cleaned.match(/^([\d.,]+)$/);
  if (digit) return parseFloat(digit[1].replace(/,/g, ""));

  const milMatch = cleaned.match(/^(\d+(?:[.,]\d+)?)\s*(mil|thousand|k)$/);
  if (milMatch) return parseFloat(milMatch[1].replace(/,/g, ".")) * 1000;
  return null;
}

const VALID_TARIFFS = ["1", "1A", "1B", "1C", "1D", "1E", "1F", "DAC"] as const;

export function extractFromTranscript(text: string): VoiceExtraction {
  const fields: ExtractedVoiceField[] = [];
  const raw = text;
  const lower = text.toLowerCase();

  const hasDac = /\bdac\b/i.test(text);

  const tariffMatch = lower.match(
    /\btarif[ao]\s*(1[a-f]?|dac)\b|\b(?:soy|estoy en)\s+(dac)\b|\b(dac)\s+(?:tarifa|cfe)/i,
  );
  if (tariffMatch) {
    const code = (tariffMatch[1] ?? tariffMatch[2] ?? tariffMatch[3]).toUpperCase();
    if (VALID_TARIFFS.includes(code as (typeof VALID_TARIFFS)[number])) {
      fields.push({ kind: "tariff", code });
    }
  } else if (hasDac) {
    fields.push({ kind: "tariff", code: "DAC" });
  }

  // Consumo kWh.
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
      if (n > 1500) {
        fields.push({ kind: "annualKwh", value: Math.round(n) });
      } else {
        fields.push({
          kind: "monthlyKwh",
          value: Math.round(n),
          annual: Math.round(n * 12),
        });
      }
    }
  }

  // Pago mensual MXN.
  const mxnMatches = Array.from(
    text.matchAll(
      /(?:pago|gasto|cuesta|\$|mxn)\s*(\d+(?:[.,]\d+)?\s*(?:mil|thousand|k)?)\s*(?:pesos|mxn|\$)?(?:\s+(?:al\s+mes|mensual(?:es)?|por\s+mes|a\s+la\s+mes|monthly|cada\s+mes))?/gi,
    ),
  );
  for (const mm of mxnMatches) {
    const n = parseNumberWord(mm[1]);
    if (n == null || n < 100) continue;
    const annual = mxnMonthlyToAnnualKwh(n, hasDac);
    if (annual >= 600 && annual <= 60000) {
      fields.push({ kind: "monthlyMxn", value: n, estimatedKwh: annual });
    }
  }

  // Área m².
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

/** Resuelve la mejor estimación de kWh anual entre todas las señales.
 *  Prioridad: annualKwh > bimonthlyKwh > monthlyKwh > monthlyMxn. */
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
