"use client";

/**
 * MapFirstShell — Sprint H1.
 *
 * Paradigma Map-First (Gemini cross-audit 2026-05-17):
 *
 *   - Mapa satelital full-bleed (100vw / 100vh - nav) como fondo.
 *   - Panel formulario izquierdo: glass card flotante con backdrop-blur.
 *   - Panel resultados derecho: aparece al estimar; placeholder mientras tanto.
 *   - SiteNav transparente con blur sobre el mapa.
 *
 * Estado compartido vía `MapShellContext`: lat/lon/azimuth sincronizados
 * entre el mapa de fondo y la EstimatorForm en el panel izquierdo.
 *
 * Sprint H1 NO esconde aún el mini-map de EstimatorForm. H2/H3 lo harán
 * (eliminando duplicación). Por ahora coexisten — la fuente de verdad
 * para el centro del mapa es el de fondo; el form solo refleja coords.
 */
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";

import { MapShellProvider, useMapShell } from "@/components/MapShellContext";
import { SiteNav } from "@/components/SiteNav";
import { TrustCard } from "@/components/TrustCard";

const EstimatorForm = dynamic(
  () =>
    import("./EstimatorForm").then((m) => ({ default: m.EstimatorForm })),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-xl border border-dashed bg-background/60 p-8 text-center text-sm text-muted-foreground backdrop-blur">
        Cargando estimador…
      </div>
    ),
  },
);

const LocationMap = dynamic(() => import("./LocationMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-muted/30 text-sm text-muted-foreground">
      Cargando mapa…
    </div>
  ),
});

// MapAzimuthOverlay lee del contexto MapShell que solo se hidrata en
// cliente (EstimatorForm es dynamic ssr:false). Si SSR-eamos el overlay
// veríamos un valor distinto al primer paint client, lo que dispara
// React #418. Lo cargamos también ssr:false.
const MapAzimuthOverlay = dynamic(
  () =>
    import("./MapAzimuthOverlay").then((m) => ({
      default: m.MapAzimuthOverlay,
    })),
  { ssr: false },
);

function BackgroundMap() {
  const { lat, lon, setLat, setLon, setFlyTo } = useMapShell();
  return (
    <LocationMap
      lat={parseFloat(lat) || 19.62}
      lon={parseFloat(lon) || -99.32}
      onLocationChange={(la, lo) => {
        setLat(la.toFixed(6));
        setLon(lo.toFixed(6));
      }}
      registerFlyTo={setFlyTo}
      height="fullbleed"
    />
  );
}

function HeroBanner() {
  const t = useTranslations("header");
  return (
    <div className="pointer-events-none mb-6 max-w-2xl">
      <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1 font-[family-name:var(--font-mono)] text-xs uppercase tracking-widest text-muted-foreground backdrop-blur">
        <span className="size-1.5 rounded-full bg-emerald-500" />
        {t("tag")}
      </div>
      <h1 className="mt-3 text-4xl font-light tracking-tight text-foreground drop-shadow-sm lg:text-5xl">
        {t("title")}{" "}
        <span className="font-bold">{t("titleEmphasis")}</span>
      </h1>
    </div>
  );
}

export function MapFirstShell() {
  return (
    <MapShellProvider>
      <main className="relative min-h-dvh bg-background">
        {/* Capa 0: mapa fullbleed fijo */}
        <div className="fixed inset-0 z-0">
          <BackgroundMap />
        </div>

        {/* Capa 1: contenido scroll sobre el mapa */}
        <div className="relative z-10 flex min-h-dvh flex-col">
          {/* Nav transparente con blur */}
          <div className="sticky top-0 z-20 border-b border-border/40 bg-background/70 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="mx-auto max-w-7xl px-4 py-2 lg:px-6">
              <SiteNav current="home" />
            </div>
          </div>

          {/* Grid principal: form izquierda + result derecha sobre map */}
          <div className="flex-1 px-4 py-6 lg:px-8 lg:py-10">
            <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[minmax(0,440px)_1fr]">
              {/* Panel izquierdo: hero + form */}
              <div className="flex flex-col gap-4">
                <HeroBanner />
                <div className="rounded-xl border border-border/60 bg-background/85 shadow-xl backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
                  <div className="p-4 lg:p-6">
                    <EstimatorForm />
                  </div>
                </div>
                {/* TrustCard al final, también con glass */}
                <div className="rounded-xl border border-emerald-200/60 bg-emerald-50/70 backdrop-blur supports-[backdrop-filter]:bg-emerald-50/55">
                  <TrustCard />
                </div>
              </div>

              {/* Panel derecho: brújula azimut grande (H2) + placeholder
                  resultado (H4 lo reemplazará por result panel real). */}
              <div className="hidden flex-col gap-4 lg:flex">
                <div className="sticky top-24 flex flex-col items-end gap-4">
                  <MapAzimuthOverlay />
                  <div
                    aria-hidden="true"
                    className="w-full rounded-xl border border-dashed border-border/50 bg-background/40 p-8 text-center text-sm text-muted-foreground backdrop-blur"
                  >
                    El resultado aparecerá aquí tras estimar. Mientras tanto,
                    el mapa de fondo te ayuda a ubicar tu techo con precisión.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </MapShellProvider>
  );
}
