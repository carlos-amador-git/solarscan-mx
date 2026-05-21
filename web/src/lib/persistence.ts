/**
 * persistence — Sprint I4 + K1 + L2.5-B + L2.5.1 + M3 (P2.1 refactor).
 *
 * Storage shape v2 (M3 — P2.1 fix Gemini cross-audit):
 *   {
 *     schemaVersion: 2,
 *     activeDraft: ActiveDraftInternal | null,
 *     savedCalculations: Record<uuid, SavedCalculation>,
 *   }
 *
 * Antes (v1): un solo dict `calculations` mezclaba el autosave (id mágico
 * "draft_session") con UUIDs reales — `id: string` polimórfico requería
 * checks `id !== DRAFT_SESSION_ID` en cada función. Si una migración futura
 * cambia el formato del draft o sus reglas (TTL distinto, schema distinto),
 * el riesgo de tocar accidentalmente los UUID era alto.
 *
 * v2 separa los dos conceptos:
 *  - activeDraft vive en su propio slot, con su propio TTL (7 días).
 *  - savedCalculations son UUIDs, con su propio TTL (30 días, LFPDPPP).
 *
 * Migración: al leer, si v2 no existe pero sí v1, leemos v1, migramos a v2
 * y borramos v1. Silencioso para el usuario.
 *
 * API pública estable: ningún consumidor (EstimatorForm, MisCalculosPage,
 * CompararPage) necesita cambiar. `loadDraft` sigue devolviendo
 * SavedCalculation con `id: "draft_session"` sintético — eso preserva el
 * shape de hidratación que ya hace `restore` de cálculos UUID.
 */
import type { EstimateResponse } from "@/lib/api";

const STORAGE_KEY_V2 = "solarscan-state-v2";
const STORAGE_KEY_V1 = "solarscan-state-v1"; // legacy, migración silenciosa
const TTL_DRAFT_MS = 7 * 24 * 60 * 60 * 1000; // 7 días — autosave
const TTL_SAVED_MS = 30 * 24 * 60 * 60 * 1000; // 30 días — UUIDs (LFPDPPP)
const MAX_SAVED = 20;

/**
 * Reservado para clientes externos que quieran identificar el "modo draft"
 * en código que aún recibe SavedCalculation desde loadDraft. Internamente
 * v2 ya no usa este id como llave de storage — solo se inyecta como `.id`
 * sintético en el shape de retorno.
 */
export const DRAFT_SESSION_ID = "draft_session";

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
  area_recommendation?: {
    area_m2: number;
    panels: number;
    kwp: number;
  };
};

export type SavedCalculation = {
  /**
   * UUID v4 para cálculos guardados. Para el draft devuelto por loadDraft,
   * es `DRAFT_SESSION_ID` sintético (no llave de storage real).
   */
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  input: CalculationInput;
  output: EstimateResponse | null;
};

type ActiveDraftInternal = {
  input: CalculationInput;
  output: EstimateResponse | null;
  createdAt: string;
  updatedAt: string;
};

type StorageShapeV2 = {
  schemaVersion: 2;
  activeDraft: ActiveDraftInternal | null;
  savedCalculations: Record<string, SavedCalculation>;
};

// Shape v1 legacy — solo se usa durante migración.
type StorageShapeV1Legacy = {
  schemaVersion: 1;
  calculations: Record<string, SavedCalculation>;
};

function emptyState(): StorageShapeV2 {
  return { schemaVersion: 2, activeDraft: null, savedCalculations: {} };
}

function migrateV1toV2(v1: StorageShapeV1Legacy): StorageShapeV2 {
  const next: StorageShapeV2 = emptyState();
  for (const [id, calc] of Object.entries(v1.calculations ?? {})) {
    if (id === DRAFT_SESSION_ID) {
      next.activeDraft = {
        input: calc.input,
        output: calc.output,
        createdAt: calc.createdAt,
        updatedAt: calc.updatedAt,
      };
    } else {
      next.savedCalculations[id] = calc;
    }
  }
  return next;
}

function readRaw(): StorageShapeV2 | null {
  if (typeof window === "undefined") return null;
  try {
    // Path 1: ya está en v2.
    const rawV2 = window.localStorage.getItem(STORAGE_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as StorageShapeV2;
      if (parsed?.schemaVersion === 2 && parsed.savedCalculations) {
        return parsed;
      }
    }
    // Path 2: solo v1 disponible — migrar y persistir.
    const rawV1 = window.localStorage.getItem(STORAGE_KEY_V1);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1) as StorageShapeV1Legacy;
      if (parsedV1?.schemaVersion === 1 && parsedV1.calculations) {
        const migrated = migrateV1toV2(parsedV1);
        // Persistimos la migración y borramos v1 para que la próxima
        // lectura sea barata y no se acumulen dos copias.
        try {
          window.localStorage.setItem(
            STORAGE_KEY_V2,
            JSON.stringify(migrated),
          );
          window.localStorage.removeItem(STORAGE_KEY_V1);
        } catch {
          // No-op si write falla; la migración se reintenta en la siguiente lectura.
        }
        return migrated;
      }
    }
    return null;
  } catch {
    return null;
  }
}

function writeRaw(state: StorageShapeV2): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(state));
  } catch {
    // QuotaExceeded u otros — silenciar; no debe romper la UI.
  }
}

/**
 * Defensive helper: el updatedAt podría ser inválido (registros corruptos
 * o legacy). Devuelve true si está utilizable.
 */
function isValidIsoString(s: unknown): s is string {
  if (typeof s !== "string") return false;
  return Number.isFinite(new Date(s).getTime());
}

/**
 * Purga el activeDraft si excede TTL. Devuelve 1 si purgó, 0 si no.
 */
function pruneDraftIfExpired(state: StorageShapeV2): number {
  if (!state.activeDraft) return 0;
  if (!isValidIsoString(state.activeDraft.updatedAt)) {
    state.activeDraft = null;
    return 1;
  }
  const age = Date.now() - new Date(state.activeDraft.updatedAt).getTime();
  if (age > TTL_DRAFT_MS) {
    state.activeDraft = null;
    return 1;
  }
  return 0;
}

/**
 * Purga savedCalculations expirados (TTL_SAVED_MS) o con updatedAt inválido.
 * Devuelve cuántos removió.
 */
function pruneSavedExpired(state: StorageShapeV2): number {
  const now = Date.now();
  let removed = 0;
  for (const [id, calc] of Object.entries(state.savedCalculations)) {
    if (!isValidIsoString(calc?.updatedAt)) {
      delete state.savedCalculations[id];
      removed += 1;
      continue;
    }
    const age = now - new Date(calc.updatedAt).getTime();
    if (age > TTL_SAVED_MS) {
      delete state.savedCalculations[id];
      removed += 1;
    }
  }
  return removed;
}

/**
 * Purga explícita de expirados (draft + saved). Devuelve total purgados.
 */
export function purgeExpired(): number {
  const state = readRaw();
  if (!state) return 0;
  const removed = pruneDraftIfExpired(state) + pruneSavedExpired(state);
  if (removed > 0) writeRaw(state);
  return removed;
}

// === Draft autosave ===

/** Guarda/actualiza el autosave en activeDraft. Idempotente. */
export function saveDraft(
  input: CalculationInput,
  output: EstimateResponse | null,
): void {
  const state = readRaw() ?? emptyState();
  const now = new Date().toISOString();
  state.activeDraft = {
    input,
    output,
    createdAt: state.activeDraft?.createdAt ?? now,
    updatedAt: now,
  };
  pruneDraftIfExpired(state); // sanity: si quedó algo inválido, drop antes de escribir
  writeRaw(state);
}

/**
 * Devuelve el draft como SavedCalculation con id sintético DRAFT_SESSION_ID
 * para preservar el shape esperado por consumidores (EstimatorForm hidrata
 * con el mismo código que un restore UUID). Devuelve null si vacío/expirado.
 */
export function loadDraft(): SavedCalculation | null {
  const state = readRaw();
  if (!state?.activeDraft) return null;
  if (!isValidIsoString(state.activeDraft.updatedAt)) return null;
  const age = Date.now() - new Date(state.activeDraft.updatedAt).getTime();
  if (age > TTL_DRAFT_MS) return null;
  return {
    id: DRAFT_SESSION_ID,
    name: "Sesión actual",
    createdAt: state.activeDraft.createdAt,
    updatedAt: state.activeDraft.updatedAt,
    input: state.activeDraft.input,
    output: state.activeDraft.output,
  };
}

/** Borra solo el autosave; savedCalculations sobreviven. */
export function clearDraft(): void {
  const state = readRaw();
  if (!state) return;
  state.activeDraft = null;
  writeRaw(state);
}

// === Cálculos guardados (UUID) ===

/**
 * Genera un UUID v4. Cascada de robustez:
 *  1. crypto.randomUUID() — primera elección (Chrome 92+, FF 95+, Safari 15.4+).
 *  2. crypto.getRandomValues() — fallback que NO requiere secure context
 *     (cubre LAN HTTP testing — Gemini NP1.1 fix).
 *  3. Throw explícito — falla rápido en vez de regresar a Math.random.
 */
function uuidv4(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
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

/** Sugiere un nombre automático "Sistema X kWp · lat, lon". */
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
  state.savedCalculations[id] = calc;

  // FIFO si excede MAX_SAVED. M3 nota: ya no necesitamos filtrar draft
  // porque vive en su propio slot.
  const all = Object.values(state.savedCalculations);
  if (all.length > MAX_SAVED) {
    const sorted = all.sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
    const toDelete = sorted.slice(0, all.length - MAX_SAVED);
    for (const c of toDelete) delete state.savedCalculations[c.id];
  }

  writeRaw(state);
  return calc;
}

/**
 * Lista cálculos guardados (NO incluye draft), ordenados por fecha desc.
 * Side-effect: purga expirados antes de devolver (defensa LFPDPPP).
 */
export function listCalculations(): SavedCalculation[] {
  const state = readRaw();
  if (!state) return [];
  const removed = pruneSavedExpired(state);
  if (removed > 0) writeRaw(state);
  return Object.values(state.savedCalculations).sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

/**
 * Devuelve un cálculo guardado por UUID. NUNCA devuelve el draft (para
 * eso usa `loadDraft()`). Si el cálculo está expirado, devuelve null.
 */
export function getCalculation(id: string): SavedCalculation | null {
  const state = readRaw();
  if (!state) return null;
  const calc = state.savedCalculations[id];
  if (!calc) return null;
  if (!isValidIsoString(calc.updatedAt)) return null;
  const age = Date.now() - new Date(calc.updatedAt).getTime();
  if (age > TTL_SAVED_MS) return null;
  return calc;
}

export function deleteCalculation(id: string): void {
  const state = readRaw();
  if (!state) return;
  delete state.savedCalculations[id];
  writeRaw(state);
}

export function renameCalculation(id: string, newName: string): boolean {
  const state = readRaw();
  if (!state) return false;
  const calc = state.savedCalculations[id];
  if (!calc) return false;
  calc.name = newName;
  calc.updatedAt = new Date().toISOString();
  writeRaw(state);
  return true;
}

/**
 * LFPDPPP cancelación — borra TODO. Limpia v2 y v1 (por si quedó algo
 * legacy). Idempotente.
 */
export function clearAll(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY_V2);
    window.localStorage.removeItem(STORAGE_KEY_V1);
  } catch {
    // No-op
  }
}

/**
 * LFPDPPP portabilidad — dump JSON listo para descarga.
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
    activeDraft: state.activeDraft,
    savedCalculations: state.savedCalculations,
  };
  return JSON.stringify(exportObj, null, 2);
}
