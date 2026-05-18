/**
 * persistence — Sprint I4 (esquema unificado con K1 per Gemini cross-audit).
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
 */
import type { EstimateResponse } from "@/lib/api";

const STORAGE_KEY = "solarscan-state-v1";
const TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 días
const MAX_SAVED = 20;
export const DRAFT_SESSION_ID = "draft_session";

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

/** Filtra cálculos viejos (>TTL) excepto los explícitamente guardados (no draft). */
function pruneExpired(state: StorageShape): StorageShape {
  const now = Date.now();
  const next: StorageShape = { schemaVersion: 1, calculations: {} };
  for (const [id, calc] of Object.entries(state.calculations)) {
    const age = now - new Date(calc.updatedAt).getTime();
    if (id !== DRAFT_SESSION_ID || age <= TTL_MS) {
      next.calculations[id] = calc;
    }
  }
  return next;
}

/** Guarda/actualiza el autosave (id reservado). Idempotente. */
export function saveDraft(input: CalculationInput, output: EstimateResponse | null): void {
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
  writeRaw(pruneExpired(state));
}

/** Lee el autosave si existe y NO está expirado. */
export function loadDraft(): SavedCalculation | null {
  const state = readRaw();
  if (!state) return null;
  const draft = state.calculations[DRAFT_SESSION_ID];
  if (!draft) return null;
  const age = Date.now() - new Date(draft.updatedAt).getTime();
  if (age > TTL_MS) return null;
  return draft;
}

/** Borra solo el autosave (los cálculos guardados explícitamente sobreviven). */
export function clearDraft(): void {
  const state = readRaw();
  if (!state) return;
  delete state.calculations[DRAFT_SESSION_ID];
  writeRaw(state);
}

// === Cálculos guardados (Sprint K1 — implementación temprana) ===

function uuidv4(): string {
  // Sufice para localStorage (no es security-sensitive). Crypto API si está.
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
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
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
    const toDelete = sorted.slice(0, userCalcs.length - MAX_SAVED);
    for (const c of toDelete) delete state.calculations[c.id];
  }

  writeRaw(state);
  return calc;
}

export function listCalculations(): SavedCalculation[] {
  const state = readRaw();
  if (!state) return [];
  return Object.values(state.calculations)
    .filter((c) => c.id !== DRAFT_SESSION_ID)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function getCalculation(id: string): SavedCalculation | null {
  const state = readRaw();
  return state?.calculations[id] ?? null;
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
