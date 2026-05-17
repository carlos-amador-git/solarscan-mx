"use client";

/**
 * TrustCard — Sprint A2 → reescrito en Sprint F6 (2026-05-17).
 *
 * Antes: 3 pilares defensivos ("Por qué confiar...") que mostraban
 * Open source + Fuentes oficiales + API pública. Decisión CEO:
 * generaba más desconfianza que certeza y hablaba del producto, no
 * del usuario. Se reemplaza por "Qué incluye tu estimación" — 3
 * outputs concretos que recibe el usuario (generación, ahorro, payback).
 *
 * Diseño: 3 columnas en desktop, stack en mobile. Iconos lucide-react
 * sin emojis (design-standards). Sin CTAs hacia repo/dataset/API —
 * el form de estimación está justo debajo.
 *
 * Textos traducidos vía next-intl key "trustCard.*".
 */
import { Clock, LineChart, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";

type Pillar = {
  key: "generation" | "savings" | "payback";
  Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
};

const PILLARS: Pillar[] = [
  { key: "generation", Icon: LineChart },
  { key: "savings", Icon: Wallet },
  { key: "payback", Icon: Clock },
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
        {PILLARS.map(({ key, Icon }) => (
          <div key={key} className="space-y-2">
            <Icon
              aria-hidden={true}
              className="size-6 text-emerald-700"
            />
            <h3 className="font-medium text-foreground">{t(`pillars.${key}.title`)}</h3>
            <p className="text-sm text-muted-foreground">{t(`pillars.${key}.body`)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
