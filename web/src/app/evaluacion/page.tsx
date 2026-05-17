"use client";

import dynamic from "next/dynamic";

import { SiteNav } from "@/components/SiteNav";

// Lazy load para no afectar bundle home — solo se descarga al visitar /evaluacion.
const EvaluationPage = dynamic(
  () =>
    import("@/components/evaluacion/EvaluationPage").then((m) => ({
      default: m.EvaluationPage,
    })),
  { ssr: false },
);

export default function EvaluacionRoute() {
  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto max-w-6xl px-6 pt-6 lg:pt-8">
        <SiteNav current="evaluacion" />
      </div>
      <EvaluationPage />
    </main>
  );
}
