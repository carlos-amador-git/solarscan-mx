"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

/**
 * SiteFooter — Sprint N.
 *
 * Mueve links técnicos (API, Evaluación) y legales fuera del SiteNav
 * para limpiar la UX del usuario final (Consumer B2C).
 */
export function SiteFooter() {
  const t = useTranslations("siteFooter");
  return (
    <footer className="mt-8 border-t border-border/40 py-6 text-[10px] tracking-wider text-muted-foreground/60">
      <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 uppercase">
          <Link
            href="/api"
            className="transition-colors hover:text-foreground"
          >
            {t("api")}
          </Link>
          <Link
            href="/evaluacion"
            className="transition-colors hover:text-foreground"
          >
            {t("evaluacion")}
          </Link>
          <Link
            href="/legal/aviso-privacidad"
            className="transition-colors hover:text-foreground"
          >
            {t("privacy")}
          </Link>
        </div>
        <div className="font-[family-name:var(--font-mono)]">
          {t("credits")}
        </div>
      </div>
    </footer>
  );
}
