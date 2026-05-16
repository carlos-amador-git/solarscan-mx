import { EstimatorForm } from "@/components/EstimatorForm";
import { TrustCard } from "@/components/TrustCard";

export default function Home() {
  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <header className="mb-12 max-w-3xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border bg-muted/40 px-3 py-1 font-[family-name:var(--font-mono)] text-xs uppercase tracking-widest text-muted-foreground">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            solarscan-mx · pre-alpha
          </div>
          <h1 className="text-5xl font-light tracking-tight lg:text-6xl">
            Potencial solar para techos
            <span className="block font-bold">en México</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">
            Estima la generación fotovoltaica anual de un sistema en cualquier punto
            del país con datos meteorológicos PVGIS y el modelo PVWatts del NREL.
          </p>
        </header>

        <TrustCard />

        <EstimatorForm />

        <footer className="mt-24 border-t pt-8 font-[family-name:var(--font-mono)] text-xs uppercase tracking-widest text-muted-foreground">
          MD Consultoría TI · Apache 2.0
        </footer>
      </div>
    </main>
  );
}
