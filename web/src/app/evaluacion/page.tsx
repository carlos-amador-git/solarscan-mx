"use client";

import dynamic from "next/dynamic";

// Lazy load para no afectar bundle home — solo se descarga al visitar /evaluacion.
const EvaluationPage = dynamic(
  () =>
    import("@/components/evaluacion/EvaluationPage").then((m) => ({
      default: m.EvaluationPage,
    })),
  { ssr: false },
);

export default function EvaluacionRoute() {
  return <EvaluationPage />;
}
