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
import { ChevronLeft, ChevronRight, Pencil, X } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";

import { BaseLayerSelector } from "@/components/BaseLayerSelector";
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
    baseLayer,
    setPanelSide,
  } = useMapShell();
  return (
    <LocationMap
      lat={parseFloat(lat) || 19.62}
      lon={parseFloat(lon) || -99.32}
      onLocationChange={(la, lo) => {
        setLat(la.toFixed(6));
        setLon(lo.toFixed(6));
      }}
      onSideChange={setPanelSide}
      registerFlyTo={setFlyTo}
      height="fullbleed"
      baseLayer={baseLayer}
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
    <div className="pointer-events-auto inline-flex w-full flex-col items-stretch gap-2 rounded-2xl border border-border/40 bg-background/90 p-3 shadow-xl backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
      <button
        type="button"
        onClick={() => setDrawingEnabled(!drawingEnabled)}
        aria-pressed={drawingEnabled}
        className={
          "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors " +
          (drawingEnabled
            ? "bg-foreground text-background hover:bg-foreground/90"
            : "bg-primary text-primary-foreground hover:bg-primary/90")
        }
      >
        {drawingEnabled ? (
          <X className="size-4" aria-hidden />
        ) : (
          <Pencil className="size-4" aria-hidden />
        )}
        {drawingEnabled ? "Cancelar dibujo" : "Dibujar techo"}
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
    <div className="pointer-events-none mb-4 max-w-2xl">
      <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-border/50 bg-background/85 px-3 py-1 font-[family-name:var(--font-mono)] text-xs uppercase tracking-widest text-muted-foreground shadow-sm backdrop-blur">
        <span className="size-1.5 rounded-full bg-emerald-500" />
        {t("tag")}
      </div>
      <h1 className="mt-3 text-3xl font-light tracking-tight text-foreground [text-shadow:0_1px_12px_rgb(255_255_255/0.9),0_1px_2px_rgb(255_255_255/0.8)] lg:text-4xl dark:[text-shadow:0_1px_16px_rgb(0_0_0/0.9)]">
        {t("title")}{" "}
        <span className="font-bold">{t("titleEmphasis")}</span>
      </h1>
    </div>
  );
}

/** Selector de capa base flotante conectado al MapShellContext. */
function MapBaseLayerControl() {
  const { baseLayer, setBaseLayer } = useMapShell();
  return (
    <BaseLayerSelector
      active={baseLayer}
      onChange={setBaseLayer}
      className="pointer-events-auto"
    />
  );
}

/** Controles del mapa, ubicados al lado opuesto del panel principal. */
function MapControls() {
  const { panelSide } = useMapShell();
  // Panel a la izquierda → controles a la derecha, y viceversa.
  const side = panelSide === "left" ? "right-3 lg:right-6" : "left-3 lg:left-6";
  const align = panelSide === "left" ? "items-end" : "items-start";
  return (
    <div
      className={
        "pointer-events-none fixed top-16 z-20 flex w-[176px] flex-col gap-3 transition-all duration-300 lg:top-20 " +
        side +
        " " +
        align
      }
    >
      <MapBaseLayerControl />
      <DrawingToggle />
      <div className="hidden lg:block">
        <MapAzimuthOverlay />
      </div>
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

        {/* Scrim superior: gradiente protector para legibilidad del nav + hero
            sobre el satelital brillante. pointer-events-none para no bloquear
            el mapa. (UX audit 2026-05-31 — P0 legibilidad). */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-[5] h-64 bg-gradient-to-b from-background/80 via-background/35 to-transparent"
        />

        {/* Sprint I6: FAB CFE bottom-right (capa 15, sobre el mapa pero
            debajo del SiteNav z-20). pointer-events-none en el wrapper
            para no bloquear el mapa; el botón mismo es pointer-events-auto. */}
        <div className="pointer-events-none fixed bottom-4 right-4 z-[15] lg:bottom-6 lg:right-6">
          <CFEReceiptFAB />
        </div>

        {/* Controles flotantes del mapa (selector capas + dibujar + brújula).
            Se ubican al lado OPUESTO del panel principal para no solaparse
            (clon agro: panel y controles nunca se pisan). */}
        <MapControls />

        {/* Capa 1: contenido scroll sobre el mapa.
            Sprint H8: pointer-events-none en TODA la capa para que clicks
            sobre el satelital lleguen al mapa de fondo (drawing, click
            marker, drag). Cada hijo interactivo (nav, form) re-habilita. */}
        <div className="pointer-events-none relative z-10 flex min-h-dvh flex-col">
          {/* Nav transparente con blur */}
          <div className="pointer-events-auto sticky top-0 z-20 border-b border-border/40 bg-background/70 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="mx-auto max-w-7xl px-4 py-2 lg:px-6">
              <SiteNav current="home" />
            </div>
          </div>

          {/* Panel principal — clon del sidebar de agrorentable:
              · Móvil: en flujo normal (scroll), una columna.
              · Desktop (lg): panel FIXED que se desliza y se reubica al lado
                OPUESTO de donde clicaste tu techo (panelSide), con toggle. */}
          <MainPanel />
        </div>
      </main>
    </MapShellProvider>
  );
}

/** Contenido del panel (form + trust + footer). Reutilizado en móvil y desktop. */
function PanelContent() {
  return (
    <div className="flex w-full flex-col gap-4">
      <HeroBanner />
      <div className="-mt-1 flex">
        <ProgressPill />
      </div>
      <div className="rounded-2xl border border-border/50 bg-background/95 shadow-2xl backdrop-blur-md supports-[backdrop-filter]:bg-background/90">
        <div className="p-4 lg:p-6">
          <EstimatorForm />
        </div>
      </div>
      <div className="rounded-2xl border border-emerald-200/60 bg-emerald-50/80 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-emerald-50/65">
        <TrustCard />
      </div>
      <SiteFooter />
    </div>
  );
}

function MainPanel() {
  const { panelSide, panelOpen, setPanelOpen } = useMapShell();
  const isRight = panelSide === "right";

  return (
    <>
      {/* MÓVIL: flujo normal (sin reposición ni toggle). */}
      <div className="pointer-events-none flex-1 px-4 py-5 lg:hidden">
        <div className="pointer-events-auto max-w-[440px]">
          <PanelContent />
        </div>
      </div>

      {/* DESKTOP (lg+): panel fixed deslizable + reubicable. */}
      {/* Toggle con chevron, anclado al borde del panel (clon agro). */}
      <button
        type="button"
        onClick={() => setPanelOpen(!panelOpen)}
        title={panelOpen ? "Ocultar panel" : "Mostrar panel"}
        aria-label={panelOpen ? "Ocultar panel" : "Mostrar panel"}
        className={
          "pointer-events-auto fixed top-1/2 z-30 hidden h-14 w-6 -translate-y-1/2 items-center justify-center border border-border/50 bg-background/95 text-muted-foreground shadow-lg backdrop-blur transition-all duration-300 hover:bg-muted lg:flex " +
          (isRight ? "rounded-l-lg" : "rounded-r-lg")
        }
        style={
          isRight
            ? { right: panelOpen ? "26rem" : "0px", left: "auto" }
            : { left: panelOpen ? "26rem" : "0px", right: "auto" }
        }
      >
        {panelOpen
          ? isRight
            ? <ChevronRight className="size-4" />
            : <ChevronLeft className="size-4" />
          : isRight
            ? <ChevronLeft className="size-4" />
            : <ChevronRight className="size-4" />}
      </button>

      <aside
        aria-label="Panel de parámetros y resultado"
        className={
          "pointer-events-auto fixed bottom-0 top-[57px] z-20 hidden w-[26rem] overflow-y-auto px-4 py-5 transition-transform duration-300 ease-in-out lg:block " +
          (isRight ? "right-0" : "left-0") +
          " " +
          (panelOpen
            ? "translate-x-0"
            : isRight
              ? "translate-x-full"
              : "-translate-x-full")
        }
      >
        <PanelContent />
      </aside>
    </>
  );
}
