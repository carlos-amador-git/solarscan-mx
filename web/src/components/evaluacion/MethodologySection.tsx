"use client";

/**
 * MethodologySection — sección estática con citas.
 *
 * Aparece full-width abajo de las dos columnas. Lista los papers/normas
 * que el experto puede usar para auditar el modelo.
 */

import { useTranslations } from "next-intl";

type Props = {
  citations: string[];
};

// Citas fallback cuando el response aún no llegó (mantener sincronizado con backend).
const FALLBACK_CITATIONS = [
  "NREL TR-6A20-62641 — PVWatts v5 Manual",
  "IEC 61724-1:2021 — Photovoltaic system performance",
  "IEA PVPS Task 13 Report 18 — Uncertainties in Yield Assessments",
  "Perez et al. 1990, Solar Energy 44(5):271",
  "Jordan & Kurtz 2012, Prog. Photovolt. Res. Appl. 21:12",
  "Holmgren, Hansen, Mikofski 2018, JOSS 3(29):884 (pvlib)",
];

export function MethodologySection({ citations }: Props) {
  const t = useTranslations("evaluacion.methodology");
  const list = citations.length > 0 ? citations : FALLBACK_CITATIONS;
  return (
    <section
      data-testid="methodology-section"
      className="mt-12 border-t pt-8"
      aria-labelledby="methodology-heading"
    >
      <h2 id="methodology-heading" className="text-sm font-medium uppercase tracking-widest">
        {t("title")}
      </h2>
      <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
        {t("intro")}
      </p>
      <div className="mt-4">
        <div className="text-xs uppercase tracking-widest text-muted-foreground">
          {t("citations")}
        </div>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
          {list.map((c) => (
            <li key={c} className="text-foreground/80">
              {c}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
