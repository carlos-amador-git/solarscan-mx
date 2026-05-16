/**
 * Locale management — cookie-based (sin URL routing).
 *
 * Decisión arquitectónica: usamos cookie en vez de URL prefix porque:
 * 1. Mantiene URLs limpias (no /es/, /en/) → no rompe links existentes
 * 2. Simpler — no middleware de routing, no [locale] folder
 * 3. Próximo a futuro: si SEO requiere prefijos, next-intl soporta migración
 *
 * Trade-off: la versión EN no es indexable independientemente por crawlers,
 * pero para MVP enfocado a México es aceptable.
 */

export const LOCALES = ["es", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "es";
export const LOCALE_COOKIE = "NEXT_LOCALE";

export function isValidLocale(value: string | undefined): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}
