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
import { ProgressPill } from "@/components/ProgressPill";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteNav } from "@/components/SiteNav";
import { TrustCard } from "@/components/TrustCard";
import { recommendFromArea } from "@/lib/solarArea";
import { validatePolygonArea } from "@/lib/validation";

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

// Sprint I6: FAB CFE incluye ReceiptUploader + Dialog (Radix base-ui),
// lazy + ssr:false para no inflar bundle inicial.
const CFEReceiptFAB = dynamic(
  () =>
    import("./CFEReceiptFAB").then((m) => ({ default: m.CFEReceiptFAB })),
  { ssr: false },
);

function BackgroundMap() {
  const {
    lat,
    lon,
    setLat,
    setLon,
    setFlyTo,
    drawingEnabled,
    setAreaRecommendation,
  } = useMapShell();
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
      drawingEnabled={drawingEnabled}
      onPolygonComplete={(area_m2) => {
        // Sprint I3: validar área antes de aplicar recomendación.
        const issue = validatePolygonArea(area_m2);
        if (issue) {
          // Warning visible vía areaRecommendation con marca; UX usa
          // el toggle del DrawingToggle para mostrar el mensaje.
          // Aún así guardamos el area para que el usuario vea el dato.
          const r = recommendFromArea(area_m2);
          setAreaRecommendation({
            area_m2: r.area_m2_rounded,
            panels: r.panels_recommended,
            kwp: r.capacity_kwp_rounded,
            warning: issue.message,
          });
          return;
        }
        const r = recommendFromArea(area_m2);
        setAreaRecommendation({
          area_m2: r.area_m2_rounded,
          panels: r.panels_recommended,
          kwp: r.capacity_kwp_rounded,
        });
      }}
      onPolygonClear={() => setAreaRecommendation(null)}
    />
  );
}

function DrawingToggle() {
  const { drawingEnabled, setDrawingEnabled, areaRecommendation } =
    useMapShell();
  return (
    <div className="pointer-events-auto inline-flex flex-col items-stretch gap-2 rounded-xl border border-border/40 bg-background/85 p-3 shadow-xl backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
      <button
        type="button"
        onClick={() => setDrawingEnabled(!drawingEnabled)}
        aria-pressed={drawingEnabled}
        className={
          "rounded-lg px-4 py-2 text-sm font-medium transition-colors " +
          (drawingEnabled
            ? "bg-foreground text-background hover:bg-foreground/90"
            : "bg-primary text-primary-foreground hover:bg-primary/90")
        }
      >
        {drawingEnabled ? "✕ Cancelar dibujo" : "✏️ Dibujar techo"}
      </button>
      {drawingEnabled && !areaRecommendation && (
        <p className="max-w-[200px] text-xs text-muted-foreground">
          Click sobre el mapa para marcar cada esquina del techo, doble click
          para cerrar el polígono.
        </p>
      )}
      {areaRecommendation && (
        <div
          role="status"
          aria-live="polite"
          className={
            "rounded-md border p-2 text-xs " +
            (areaRecommendation.warning
              ? "border-destructive/40 bg-destructive/5"
              : "border-amber-200 bg-amber-50/80")
          }
        >
          <div className="font-[family-name:var(--font-mono)] text-amber-900">
            {areaRecommendation.area_m2.toLocaleString("es-MX")} m² ≈{" "}
            <span className="font-bold">{areaRecommendation.kwp} kWp</span>
          </div>
          <div className="text-amber-800/80">
            {areaRecommendation.panels} paneles de 400-550 Wp
          </div>
          {/* Sprint I3: warning si el área cae fuera del rango razonable. */}
          {areaRecommendation.warning && (
            <p className="mt-1 text-destructive">
              ⚠ {areaRecommendation.warning}
            </p>
          )}
        </div>
      )}
    </div>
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

        {/* Sprint I6: FAB CFE bottom-right (capa 15, sobre el mapa pero
            debajo del SiteNav z-20). pointer-events-none en el wrapper
            para no bloquear el mapa; el botón mismo es pointer-events-auto. */}
        <div className="pointer-events-none fixed bottom-4 right-4 z-[15] lg:bottom-6 lg:right-6">
          <CFEReceiptFAB />
        </div>

        {/* Capa 1: contenido scroll sobre el mapa.
            Sprint H8: pointer-events-none en TODA la capa para que clicks
            sobre el satelital lleguen al mapa de fondo (drawing, click
            marker, drag). Cada hijo interactivo (nav, form, widgets)
            re-habilita pointer-events-auto explícito. */}
        <div className="pointer-events-none relative z-10 flex min-h-dvh flex-col">
          {/* Nav transparente con blur */}
          <div className="pointer-events-auto sticky top-0 z-20 border-b border-border/40 bg-background/70 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="mx-auto max-w-7xl px-4 py-2 lg:px-6">
              <SiteNav current="home" />
            </div>
          </div>

          {/* Grid principal: form izquierda + result derecha sobre map.
              Sprint H8: pointer-events-none en wrappers para que clicks
              sobre el satelital LLEGUEN al mapa de fondo. Solo el form
              panel + widgets interactivos re-habilitan pointer-events-auto. */}
          <div className="pointer-events-none flex-1 px-4 py-6 lg:px-8 lg:py-10">
            <div className="pointer-events-none mx-auto grid max-w-7xl gap-6 lg:grid-cols-[minmax(0,440px)_1fr]">
              {/* Panel izquierdo: hero + progress pill + form */}
              <div className="pointer-events-auto flex flex-col gap-4">
                <HeroBanner />
                {/* Sprint I2: progreso visual antes del form. */}
                <div className="-mt-2 flex">
                  <ProgressPill />
                </div>
                <div className="rounded-xl border border-border/60 bg-background/85 shadow-xl backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
                  <div className="p-4 lg:p-6">
                    <EstimatorForm />
                  </div>
                </div>
                {/* TrustCard al final, también con glass */}
                <div className="rounded-xl border border-emerald-200/60 bg-emerald-50/70 backdrop-blur supports-[backdrop-filter]:bg-emerald-50/55">
                  <TrustCard />
                </div>
                {/* Sprint N: Footer con links secundarios en el panel. */}
                <SiteFooter />
              </div>

              {/* Panel derecho: drawing toggle (H8) + brújula (H2) +
                  placeholder resultado (H4 → reemplazado por result real).
                  Sprint H8: pointer-events-none en wrappers para que clicks
                  sobre el satelital LLEGUEN al mapa. Solo los widgets
                  interactivos (DrawingToggle, etc.) tienen pointer-events-auto. */}
              <div className="pointer-events-none hidden flex-col gap-4 lg:flex">
                <div className="pointer-events-none sticky top-24 flex flex-col items-end gap-4">
                  <DrawingToggle />
                  <MapAzimuthOverlay />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none w-full rounded-xl border border-dashed border-border/50 bg-background/40 p-8 text-center text-sm text-muted-foreground backdrop-blur"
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
