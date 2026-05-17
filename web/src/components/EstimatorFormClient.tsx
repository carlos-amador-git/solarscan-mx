"use client";

/**
 * EstimatorFormClient — wrapper Sprint H pre-fix (2026-05-17).
 *
 * Dynamic ssr:false del EstimatorForm para eliminar React #418 hydration
 * warning persistente que no fue resoluble con suppressHydrationWarning
 * ni con gate mounted ni con fix de Gemini (consolidar metadata + SW v2).
 *
 * Trade-off:
 *   - Pro: cero hydration mismatch (no hay SSR de este subtree).
 *   - Con: el form no aparece en HTML estático → Lighthouse SEO no ve los
 *     labels del estimador. La home sigue tiendo TrustCard + heading SSR-ed
 *     (que sí indexan), pero los inputs no.
 *
 * El Sprint H (Map-First redesign) puede reescribir esto y eliminar el
 * wrapper si encuentra la causa del mismatch.
 */
import dynamic from "next/dynamic";

const EstimatorForm = dynamic(
  () => import("./EstimatorForm").then((m) => ({ default: m.EstimatorForm })),
  {
    ssr: false,
    loading: () => (
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="rounded-xl border border-dashed bg-muted/30 p-12 text-center text-sm text-muted-foreground">
          Cargando estimador…
        </div>
        <div className="rounded-xl border border-dashed bg-muted/30 p-12 text-center text-sm text-muted-foreground">
          Resultados aparecerán aquí.
        </div>
      </div>
    ),
  },
);

export function EstimatorFormClient() {
  return <EstimatorForm />;
}
