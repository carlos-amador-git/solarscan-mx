"use client";

/**
 * RisksAndTips — Sprint I5.
 *
 * 2 cards lado a lado (amber/risk + emerald/tip) con insights
 * accionables derivados client-side desde EstimateResponse. Sin LLM,
 * sin server roundtrip. Render-once after estimate.
 *
 * Filosofía: max 3 items por card. Si no hay nada que decir en una
 * dimensión, ocultamos esa card. Si no hay nada de nada, render nada.
 */
import { AlertTriangle, Lightbulb } from "lucide-react";

import { deriveInsights, type InsightContext } from "@/lib/insights";

export function RisksAndTips(props: InsightContext) {
  const { risks, tips } = deriveInsights(props);
  if (risks.length === 0 && tips.length === 0) return null;

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {risks.length > 0 && (
        <div
          role="region"
          aria-label="Riesgos y advertencias"
          className="rounded-lg border-l-4 border-l-amber-500 bg-amber-50/60 p-3"
        >
          <div className="mb-2 flex items-center gap-2 text-amber-900">
            <AlertTriangle className="size-4" aria-hidden="true" />
            <h4 className="font-[family-name:var(--font-mono)] text-[11px] font-semibold uppercase tracking-widest">
              Riesgos
            </h4>
          </div>
          <ul className="space-y-1.5">
            {risks.map((r) => (
              <li key={r.id} className="text-xs leading-snug text-amber-900">
                <span className="mr-1 text-amber-600">•</span>
                {r.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {tips.length > 0 && (
        <div
          role="region"
          aria-label="Tips y oportunidades"
          className="rounded-lg border-l-4 border-l-emerald-600 bg-emerald-50/60 p-3"
        >
          <div className="mb-2 flex items-center gap-2 text-emerald-900">
            <Lightbulb className="size-4" aria-hidden="true" />
            <h4 className="font-[family-name:var(--font-mono)] text-[11px] font-semibold uppercase tracking-widest">
              Tips
            </h4>
          </div>
          <ul className="space-y-1.5">
            {tips.map((tip) => (
              <li key={tip.id} className="text-xs leading-snug text-emerald-900">
                <span className="mr-1 text-emerald-600">💡</span>
                {tip.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
