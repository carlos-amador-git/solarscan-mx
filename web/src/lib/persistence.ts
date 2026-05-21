/**
 * persistence — Sprint I4 + K1 + L2.5-B fix cross-audit (P0.2 + P2.2).
 *
 * Wrapper sobre localStorage para:
 *   - Autosave de la sesión actual (id reservado `draft_session`).
 *   - Cálculos guardados explícitamente por el usuario (id UUID v4, K1+).
 *
 * Razón del schema unificado: si autosave tuviera su propio formato
 * plano, K1 (lista de cálculos guardados) requeriría migración. Mejor
 * usar el formato final de K1 desde el día 1 — el autosave es solo
 * "un cálculo más" con un id especial.
 *
 * Schema versionado (v1) para migrar limpio en el futuro.
 *
 * Cambios L2.5-B vs Sprint K1:
 *  - P0.2: TTL 30 días también para cálculos guardados (UUID). Antes
 *    solo el draft tenía TTL (7 días) — los UUID se acumulaban indefinido.
 *    Esto cruzaba lat/lon + consumo CFE + tarifa = PII bajo LFPDPPP sin
 *    plazo de conservación.
 *  - P0.2: nueva función `clearAll()` para "Borrar todos mis datos"
 *    visible en /mis-calculos (derecho de cancelación LFPDPPP).
 *  - P0.2: nueva función `exportAll()` devuelve dump JSON para que el
 *    usuario respalde antes de borrar (derecho de portabilidad).
 *  - P2.2: uuidv4 ahora usa solo `crypto.randomUUID()`. Eliminado el
 *    fallback Math.random (riesgo de colisión + inseguro). Si el browser
 *    no soporta crypto.randomUUID (extremadamente raro en 2026 sobre
 *    HTTPS/localhost) la función lanza — falla rápido y explícito.
 */
import type { EstimateResponse } from "@/lib/api";

const STORAGE_KEY = "solarscan-state-v1";
const TTL_DRAFT_MS = 7 * 24 * 60 * 60 * 1000; // 7 días — autosave
const TTL_SAVED_MS = 30 * 24 * 60 * 60 * 1000; // 30 días — cálculos UUID (LFPDPPP)
const MAX_SAVED = 20;
export const DRAFT_SESSION_ID = "draft_session";

// Re-exportamos los TTL para que la UI pueda mostrarlos al usuario.
export const RETENTION_DAYS_DRAFT = 7;
export const RETENTION_DAYS_SAVED = 30;

export type CalculationInput = {
  lat: number;
  lon: number;
  capacity_kw: number;
  tilt_deg: number;
  azimuth_deg: number;
  tariff_category?: string;
  annual_consumption_kwh?: number;
  /** Si dibujó polígono. */
  area_recommendation?: {
    area_m2: number;
    panels: number;
    kwp: number;
  };
};

export type SavedCalculation = {
  /** UUID v4 (o `draft_session` reservado para autosave). */
  id: string;
  /** Auto-generado: "Casa en Mérida · 5 kWp" — el usuario puede sobreescribirlo. */
  name: string;
  /** ISO 8601. */
  createdAt: string;
  /** Última modificación (para autosave que se sobrescribe). */
  updatedAt: string;
  input: CalculationInput;
  /** Output puede ser null si todavía no se ha estimado (autosave-only). */
  output: EstimateResponse | null;
};

type StorageShape = {
  schemaVersion: 1;
  calculations: Record<string, SavedCalculation>;
};

function readRaw(): StorageShape | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StorageShape;
    if (parsed?.schemaVersion !== 1) return null;
    if (!parsed.calculations) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeRaw(state: StorageShape): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // QuotaExceeded u otros — silenciar; no debe romper la UI.
  }
}

function emptyState(): StorageShape {
  return { schemaVersion: 1, calculations: {} };
}

/**
 * Filtra cálculos expirados según TTL:
 *  - draft_session: TTL 7 días.
 *  - resto (UUIDs): TTL 30 días (P0.2 fix LFPDPPP).
 */
function pruneExpired(state: StorageShape): {
  state: StorageShape;
  removed: number;
} {
  const now = Date.now();
  const next: StorageShape = { schemaVersion: 1, calculations: {} };
  let removed = 0;
  for (const [id, calc] of Object.entries(state.calculations)) {
    // NP2.1 fix (Gemini re-audit): defensa contra registros legacy/corruptos
    // sin `updatedAt` o con valor inválido. Los tratamos como expirados
    // — sale fail-safe (perdemos data ya inválida) en vez de fail-explode.
    const updatedAtStr = calc?.updatedAt;
    if (!updatedAtStr || typeof updatedAtStr !== "string") {
      removed += 1;
      continue;
    }
    const updatedTime = new Date(updatedAtStr).getTime();
    if (!Number.isFinite(updatedTime)) {
      removed += 1;
      continue;
    }
    const age = now - updatedTime;
    const ttl = id === DRAFT_SESSION_ID ? TTL_DRAFT_MS : TTL_SAVED_MS;
    if (age <= ttl) {
      next.calculations[id] = calc;
    } else {
      removed += 1;
    }
  }
  return { state: next, removed };
}

/**
 * Purga explícita de expirados. Devuelve cuántos se eliminaron.
 * Útil para call-once-on-mount en /mis-calculos.
 */
export function purgeExpired(): number {
  const state = readRaw();
  if (!state) return 0;
  const { state: pruned, removed } = pruneExpired(state);
  if (removed > 0) writeRaw(pruned);
  return removed;
}

/** Guarda/actualiza el autosave (id reservado). Idempotente. */
export function saveDraft(
  input: CalculationInput,
  output: EstimateResponse | null,
): void {
  const state = readRaw() ?? emptyState();
  const now = new Date().toISOString();
  const existing = state.calculations[DRAFT_SESSION_ID];
  state.calculations[DRAFT_SESSION_ID] = {
    id: DRAFT_SESSION_ID,
    name: "Sesión actual",
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    input,
    output,
  };
  writeRaw(pruneExpired(state).state);
}

/** Lee el autosave si existe y NO está expirado. */
export function loadDraft(): SavedCalculation | null {
  const state = readRaw();
  if (!state) return null;
  const draft = state.calculations[DRAFT_SESSION_ID];
  if (!draft) return null;
  const age = Date.now() - new Date(draft.updatedAt).getTime();
  if (age > TTL_DRAFT_MS) return null;
  return draft;
}

/** Borra solo el autosave (los cálculos guardados explícitamente sobreviven). */
export function clearDraft(): void {
  const state = readRaw();
  if (!state) return;
  delete state.calculations[DRAFT_SESSION_ID];
  writeRaw(state);
}

// === Cálculos guardados (Sprint K1 + L2.5-B hardening) ===

/**
 * Genera un UUID v4 usando exclusivamente la Web Crypto API.
 *
 * Estrategia (L2.5.1 fix Gemini NP1.1):
 *  1. `crypto.randomUUID()` — primera elección. Requiere secure context
 *     (HTTPS o localhost). Cubre prod (Vercel/HF Spaces).
 *  2. `crypto.getRandomValues()` — fallback que NO requiere secure context.
 *     Cubre testing LAN HTTP (ej. `http://192.168.1.x:3000` desde móvil).
 *     Construye un UUID v4 RFC 4122 a partir de 16 bytes random CSPRNG.
 *  3. Si ninguna disponible — extremadamente raro en 2026 — lanzamos error
 *     explícito en vez de regresar a Math.random (que tiene colisiones).
 *
 * P2.2 fix (Sprint L2.5 original): eliminamos el fallback Math.random.
 * NP1.1 fix (Sprint L2.5.1): añadimos fallback getRandomValues robusto
 * para no romper testing LAN.
 */
function uuidv4(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    // RFC 4122 v4: byte 6 versión 0100xxxx, byte 8 variant 10xxxxxx.
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"));
    return (
      hex.slice(0, 4).join("") + "-" +
      hex.slice(4, 6).join("") + "-" +
      hex.slice(6, 8).join("") + "-" +
      hex.slice(8, 10).join("") + "-" +
      hex.slice(10, 16).join("")
    );
  }
  throw new Error(
    "Crypto API no disponible (ni randomUUID ni getRandomValues). Actualiza tu navegador.",
  );
}

/** Sugiere un nombre automático "Casa en {ciudad} · {N} kWp" sin la ciudad
 *  (la ciudad la pone el caller si tiene contexto de LocationSearch). */
export function suggestName(input: CalculationInput): string {
  const kwp = input.capacity_kw.toFixed(1).replace(/\.0$/, "");
  return `Sistema ${kwp} kWp · ${input.lat.toFixed(2)}, ${input.lon.toFixed(2)}`;
}

/** Guarda un cálculo nuevo con UUID. Devuelve el SavedCalculation final. */
export function saveCalculation(
  input: CalculationInput,
  output: EstimateResponse,
  name?: string,
): SavedCalculation {
  const state = readRaw() ?? emptyState();
  const now = new Date().toISOString();
  const id = uuidv4();
  const calc: SavedCalculation = {
    id,
    name: name ?? suggestName(input),
    createdAt: now,
    updatedAt: now,
    input,
    output,
  };
  state.calculations[id] = calc;

  // FIFO si excede MAX_SAVED (sin tocar draft_session).
  const userCalcs = Object.values(state.calculations).filter(
    (c) => c.id !== DRAFT_SESSION_ID,
  );
  if (userCalcs.length > MAX_SAVED) {
    const sorted = userCalcs.sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
    const toDelete = sorted.slice(0, userCalcs.length - MAX_SAVED);
    for (const c of toDelete) delete state.calculations[c.id];
  }

  writeRaw(state);
  return calc;
}

/**
 * Lista cálculos guardados, ordenados por fecha desc. Excluye draft.
 *
 * Side-effect L2.5-B: corre `pruneExpired` antes de devolver para que
 * cálculos expirados no aparezcan jamás en UI (defensa LFPDPPP).
 */
export function listCalculations(): SavedCalculation[] {
  const state = readRaw();
  if (!state) return [];
  const { state: pruned, removed } = pruneExpired(state);
  if (removed > 0) writeRaw(pruned);
  return Object.values(pruned.calculations)
    .filter((c) => c.id !== DRAFT_SESSION_ID)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
}

export function getCalculation(id: string): SavedCalculation | null {
  const state = readRaw();
  if (!state) return null;
  const calc = state.calculations[id];
  if (!calc) return null;
  // Defensa: si está expirado, no lo devolvemos (consistencia con listCalculations).
  const age = Date.now() - new Date(calc.updatedAt).getTime();
  const ttl = id === DRAFT_SESSION_ID ? TTL_DRAFT_MS : TTL_SAVED_MS;
  if (age > ttl) return null;
  return calc;
}

export function deleteCalculation(id: string): void {
  const state = readRaw();
  if (!state) return;
  delete state.calculations[id];
  writeRaw(state);
}

/** Renombra un cálculo guardado. */
export function renameCalculation(id: string, newName: string): boolean {
  const state = readRaw();
  if (!state) return false;
  const calc = state.calculations[id];
  if (!calc) return false;
  calc.name = newName;
  calc.updatedAt = new Date().toISOString();
  writeRaw(state);
  return true;
}

/**
 * P0.2 — Borra TODO el localStorage de solarscan (drafts + saved + cualquier
 * otro estado). Implementa el derecho de cancelación bajo LFPDPPP. Idempotente.
 */
export function clearAll(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // No-op
  }
}

/**
 * P0.2 — Exporta todo el estado para que el usuario lo respalde antes
 * de borrar. Derecho de portabilidad LFPDPPP. Devuelve string JSON ya
 * formateado, listo para `Blob` + descarga.
 */
export function exportAll(): string {
  const state = readRaw() ?? emptyState();
  const exportObj = {
    exportedAt: new Date().toISOString(),
    schemaVersion: state.schemaVersion,
    retentionPolicy: {
      draftDays: RETENTION_DAYS_DRAFT,
      savedDays: RETENTION_DAYS_SAVED,
    },
    calculations: state.calculations,
  };
  return JSON.stringify(exportObj, null, 2);
}
