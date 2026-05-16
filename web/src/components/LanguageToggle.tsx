"use client";

/**
 * LanguageToggle — Sprint C-i18n.
 *
 * Toggle ES/EN basado en cookie `NEXT_LOCALE`. Setea la cookie y recarga
 * el documento — next-intl request config (`src/i18n/request.ts`) la lee
 * en server-side y entrega los messages correctos.
 *
 * No usa next/router porque el patrón cookie-based no requiere navigation
 * por URL — solo refresh para que el RSC se re-renderice con nueva cookie.
 */
import { useLocale, useTranslations } from "next-intl";

import { LOCALE_COOKIE, type Locale } from "@/i18n/locale";

export function LanguageToggle() {
  const locale = useLocale() as Locale;
  const t = useTranslations("languageToggle");

  function switchTo(next: Locale) {
    if (next === locale) return;
    // 1 año (segundos)
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; SameSite=Lax`;
    window.location.reload();
  }

  return (
    <div className="inline-flex items-center gap-1 rounded-full border bg-muted/40 p-0.5 font-[family-name:var(--font-mono)] text-xs">
      <span className="sr-only">{t("label")}</span>
      <button
        type="button"
        onClick={() => switchTo("es")}
        aria-pressed={locale === "es"}
        className={`rounded-full px-2.5 py-1 uppercase tracking-widest transition ${
          locale === "es"
            ? "bg-foreground text-background"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        ES
      </button>
      <button
        type="button"
        onClick={() => switchTo("en")}
        aria-pressed={locale === "en"}
        className={`rounded-full px-2.5 py-1 uppercase tracking-widest transition ${
          locale === "en"
            ? "bg-foreground text-background"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        EN
      </button>
    </div>
  );
}
