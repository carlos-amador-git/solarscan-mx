"use client";

/**
 * TrustCard — Sprint A2 (i18n actualizado en Sprint C-i18n).
 *
 * Comunicación visible de los 3 ejes del distintivo de solarscan-mx:
 *   1. Open source (código auditable)
 *   2. Fuentes oficiales (CRE A/064/2018, PVGIS, NREL pvlib)
 *   3. API pública (FastAPI con OpenAPI auto-docs)
 *
 * Diseño: 3 columnas en desktop, stack en mobile. Iconos lucide-react
 * (sin emojis, según design-standards). Tipografía consistente con la
 * card de resultados. Color neutro emerald-50/border-emerald-100 para no
 * competir con la card de acción primaria del estimador.
 *
 * Textos traducidos vía next-intl key "trustCard.*".
 */
import { Code, FileCheck, FolderGit2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { REPO_URL } from "@/lib/constants";

type Pillar = {
  key: "openSource" | "officialSources" | "publicApi";
  Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  href: string;
};

const PILLARS: Pillar[] = [
  { key: "openSource", Icon: FolderGit2, href: REPO_URL },
  { key: "officialSources", Icon: FileCheck, href: "/api" },
  { key: "publicApi", Icon: Code, href: "/api" },
];

export function TrustCard() {
  const t = useTranslations("trustCard");

  return (
    <section
      aria-labelledby="trust-heading"
      className="mb-12 rounded-lg border border-emerald-100 bg-emerald-50/40 p-6"
    >
      <h2
        id="trust-heading"
        className="mb-1 font-[family-name:var(--font-mono)] text-xs uppercase tracking-widest text-emerald-900"
      >
        {t("heading")}
      </h2>
      <p className="mb-6 max-w-2xl text-sm text-emerald-900">
        {t("subtitle")}
      </p>
      <div className="grid gap-6 sm:grid-cols-3">
        {PILLARS.map(({ key, Icon, href }) => (
          <div key={key} className="space-y-2">
            <Icon
              aria-hidden={true}
              className="size-6 text-emerald-700"
            />
            <h3 className="font-medium text-foreground">{t(`pillars.${key}.title`)}</h3>
            <p className="text-sm text-muted-foreground">{t(`pillars.${key}.body`)}</p>
            <a
              href={href}
              className="inline-block text-xs font-medium uppercase tracking-widest text-emerald-800 underline-offset-4 hover:underline focus:underline focus:outline-none"
              {...(href.startsWith("http") && {
                target: "_blank",
                rel: "noopener noreferrer",
              })}
            >
              {t(`pillars.${key}.cta`)} →
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}
