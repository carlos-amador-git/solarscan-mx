/**
 * Constantes compartidas del frontend. Centralizar aquí cualquier valor
 * que pueda variar entre entornos (dev/staging/prod) o que se referencie
 * desde más de un componente.
 */

/**
 * Versión actual del Aviso de Privacidad (LFPDPPP). DEBE coincidir con
 * `AVISO_PRIVACIDAD_VERSION` del backend
 * (src/solarscan_mx/ingestion/privacy.py).
 *
 * Si actualizas el texto del Aviso, sube esta versión y reflejala en el
 * backend simultáneamente. Los leads viejos referencian la versión que
 * aceptaron.
 */
export const PRIVACY_NOTICE_VERSION =
  process.env.NEXT_PUBLIC_PRIVACY_NOTICE_VERSION ?? "2026-05-08";

/** URL base de la API. En dev apunta al uvicorn local. */
export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE ?? "http://127.0.0.1:8000";

/** URL de Swagger (auto-docs FastAPI). Vive en el backend. */
export const SWAGGER_DOCS_URL =
  process.env.NEXT_PUBLIC_SWAGGER_URL ?? `${API_BASE}/docs`;

/** URL del Aviso de Privacidad HTML. Vive en el backend. */
export const PRIVACY_NOTICE_URL =
  process.env.NEXT_PUBLIC_PRIVACY_URL ?? `${API_BASE}/legal/aviso-privacidad`;

/** URL pública del repositorio. */
export const REPO_URL = "https://github.com/MarxCha/solarscan-mx";
