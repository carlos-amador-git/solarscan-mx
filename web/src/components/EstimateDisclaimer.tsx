"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

/**
 * Disclaimer sobre el sesgo conocido del motor PV local frente a PVGIS server-side
 * (+13% CDMX/Mérida, +33% Tijuana). Mientras la revisión del experto humano (P0.3)
 * sigue activa, se muestra en todas las vistas de resultados con un formato sutil
 * que no asusta al usuario pero deja la incertidumbre explícita.
 *
 * Cuando P0.3 cierre y se elija un motor de producción, este componente se
 * actualiza con la diferencia residual o se retira.
 */
export function EstimateDisclaimer() {
  const t = useTranslations("disclaimer");
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-md border border-amber-300 bg-amber-50/60 text-xs text-amber-900">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
      >
        <span className="flex items-center gap-2">
          <span aria-hidden className="text-base leading-none">⚠</span>
          <span>
            {t("headerPrefix")}
            <strong className="font-semibold">{t("headerRange")}</strong>
            {t("headerSuffix")}
          </span>
        </span>
        <span aria-hidden className="text-amber-700">{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-amber-300/70 px-3 py-3 leading-relaxed">
          <p>{t("body1")}</p>
          <p>{t("body2")}</p>
          <p className="text-amber-700">{t("source")}</p>
        </div>
      )}
    </div>
  );
}
