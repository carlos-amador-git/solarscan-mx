"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { type CFEReceiptExtraction, postEstimate, type EstimateResponse } from "@/lib/api";
import { EstimateDisclaimer } from "./EstimateDisclaimer";
import { LocationSearch } from "./LocationSearch";
import { useOptionalMapShell } from "./MapShellContext";
import { AzimuthCompass } from "./AzimuthCompass";
import { MonthlySparkline } from "./MonthlySparkline";
import { RisksAndTips } from "./RisksAndTips";
import { RollingNumber } from "./RollingNumber";
import { VoiceCapture } from "./VoiceCapture";

// Sprint J: lazy-load del simulator (depende de Slider primitive +
// re-fetch logic; no carga hasta que el user ve el tab Financiera).
import {
  hasBlockingErrors,
  validateAnnualKwh,
  validateCapacity,
  validateForm,
} from "@/lib/validation";
import {
  clearDraft,
  getCalculation,
  loadDraft,
  saveCalculation,
  saveDraft,
} from "@/lib/persistence";
import { recommendFromArea } from "@/lib/solarArea";
import { Check, HelpCircle, Save, Wand2 } from "lucide-react";
import {
  DEFAULT_FINANCIAL_STATE,
  type FinancialFormState,
  financialFormToApi,
} from "./FinancialForm";
import { MapWrapper } from "./MapWrapper";
import { ReceiptUploader } from "./ReceiptUploader";

// Lazy-load forms que solo aparecen tras interacción (mejora TBT mobile).
const FinancialForm = dynamic(
  () => import("./FinancialForm").then((m) => ({ default: m.FinancialForm })),
  { ssr: false },
);
const LeadForm = dynamic(
  () => import("./LeadForm").then((m) => ({ default: m.LeadForm })),
  { ssr: false },
);
const QuoteComparison = dynamic(
  () =>
    import("./QuoteComparison").then((m) => ({ default: m.QuoteComparison })),
  { ssr: false },
);

// Sprint J: lazy load del ScenarioSimulator (Slider primitive + re-fetch).
const ScenarioSimulator = dynamic(
  () =>
    import("./ScenarioSimulator").then((m) => ({
      default: m.ScenarioSimulator,
    })),
  { ssr: false },
);

// Presets Sprint B1 reemplazados por LocationSearch (G2). Las 3 ciudades
// históricamente usadas como pruebas (Nicolás Romero, Mérida, Tijuana)
// ahora son buscables vía /v1/geo/search.

export function EstimatorForm() {
  const t = useTranslations("estimator");
  // Sprint H2: si el form está dentro del MapFirstShell, sincronizamos
  // lat/lon/azimuth con el contexto compartido para que el mapa fullbleed
  // refleje el estado del form (fly-to cinematográfico, flecha azimut).
  const mapShell = useOptionalMapShell();
  // Redesign 2026-05-31: dentro del shell map-first el form vive en un panel
  // flotante angosto (≤440px). El layout 2-col (form|preview) se ve apretado
  // ahí; usamos una sola columna (form → resultado debajo). Fuera del shell
  // (no usado hoy, pero seguro) mantenemos el grid 2-col original.
  const inPanel = !!mapShell;
  const [lat, setLat] = useState(mapShell?.lat ?? "19.62");
  const [lon, setLon] = useState(mapShell?.lon ?? "-99.32");
  const [capacity, setCapacity] = useState("5");
  const [tilt, setTilt] = useState("20");
  const [azimuth, setAzimuth] = useState(mapShell?.azimuth ?? "180");
  const [tariff, setTariff] = useState("");
  const [annualKwh, setAnnualKwh] = useState("");
  const [showUploader, setShowUploader] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [drawingEnabled, setDrawingEnabled] = useState(false);
  const [areaRecommendation, setAreaRecommendation] = useState<{
    area_m2: number;
    panels: number;
    kwp: number;
  } | null>(null);
  const [showFinancial, setShowFinancial] = useState(false);
  const [financialState, setFinancialState] = useState<FinancialFormState>(
    DEFAULT_FINANCIAL_STATE,
  );
  const [result, setResult] = useState<EstimateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Sprint H3: progressive disclosure. Steps 2 y 3 quedan visibles pero
  // gated (opacity-40 pointer-events-none) hasta que el usuario interactúe
  // con el paso previo. Razon Gemini: el wall of fields espanta al usuario
  // residencial; muestra "lo que viene" sin abrumar.
  const [locationTouched, setLocationTouched] = useState(false);
  const [systemTouched, setSystemTouched] = useState(false);
  // Sprint H4: result tabs Física (kWh, yield, paneles) vs Financiera
  // (investment range, payback, NPV/IRR). Default Física porque es lo
  // primero que quieren ver: "¿cuánto produce?".
  const [resultTab, setResultTab] = useState<"fisica" | "financiera">("fisica");
  // Sprint I4: si al montar encontramos draft válido en localStorage,
  // marcamos `restored` para mostrar el banner discreto "Restauramos
  // tu última sesión · Limpiar". El user puede limpiar y empezar fresh.
  const [restored, setRestored] = useState(false);
  // Sprint K1: cuando el user guarda exitosamente, mostramos ack toast.
  const [savedAck, setSavedAck] = useState<string | null>(null);
  // Sprint G6: gate visual del preview client-side. Evita hydration mismatch
  // por `toLocaleString("es-MX")` (Node sin ICU completo da fallback distinto
  // al browser). El preview solo se muestra tras hidratación.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Sprint I4 + K1: al montar, hidratar desde un calc guardado (`?restore=<id>`)
  // o desde el draft autosave de localStorage. El `?restore=` tiene precedencia
  // para que /mis-calculos pueda forzar la carga de un cálculo histórico.
  useEffect(() => {
    let source: ReturnType<typeof loadDraft> = null;
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const restoreId = params.get("restore");
      if (restoreId) {
        const calc = getCalculation(restoreId);
        if (calc) source = calc;
      }
    }
    if (!source) source = loadDraft();
    if (!source) return;
    const draft = source;
    setLat(draft.input.lat.toFixed(6));
    setLon(draft.input.lon.toFixed(6));
    setCapacity(String(draft.input.capacity_kw));
    setTilt(String(draft.input.tilt_deg));
    setAzimuth(String(draft.input.azimuth_deg));
    if (draft.input.tariff_category) setTariff(draft.input.tariff_category);
    if (draft.input.annual_consumption_kwh != null) {
      setAnnualKwh(String(draft.input.annual_consumption_kwh));
    }
    setLocationTouched(true);
    setSystemTouched(true);
    if (draft.output) setResult(draft.output);
    if (mapShell) {
      mapShell.setLat(draft.input.lat.toFixed(6));
      mapShell.setLon(draft.input.lon.toFixed(6));
      mapShell.setAzimuth(String(draft.input.azimuth_deg));
      if (draft.input.area_recommendation) {
        mapShell.setAreaRecommendation(draft.input.area_recommendation);
      }
    }
    setRestored(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sprint I4: autosave debounced cada 500ms cuando cambia algo del form.
  // Solo guardamos si el usuario INTERACTUÓ con la ubicación (no llenar el
  // localStorage por defecto con lat/lon 19.62/-99.32 inicial).
  useEffect(() => {
    if (!locationTouched) return;
    const handle = setTimeout(() => {
      saveDraft(
        {
          lat: parseFloat(lat),
          lon: parseFloat(lon),
          capacity_kw: parseFloat(capacity),
          tilt_deg: parseFloat(tilt),
          azimuth_deg: parseFloat(azimuth),
          tariff_category: tariff || undefined,
          annual_consumption_kwh: annualKwh ? parseFloat(annualKwh) : undefined,
          area_recommendation: mapShell?.areaRecommendation?.warning
            ? undefined
            : mapShell?.areaRecommendation
              ? {
                  area_m2: mapShell.areaRecommendation.area_m2,
                  panels: mapShell.areaRecommendation.panels,
                  kwp: mapShell.areaRecommendation.kwp,
                }
              : undefined,
        },
        result,
      );
    }, 500);
    return () => clearTimeout(handle);
  }, [
    lat,
    lon,
    capacity,
    tilt,
    azimuth,
    tariff,
    annualKwh,
    result,
    locationTouched,
    mapShell?.areaRecommendation,
  ]);

  // Sprint H3: si el usuario click en el BackgroundMap (no en el form),
  // sincronizamos las coords al form y marcamos location como tocada
  // para desbloquear el paso 2. Sin esto, hacer click directo en el
  // mapa satelital no avanzaría el wizard.
  useEffect(() => {
    if (!mapShell) return;
    if (mapShell.lat !== lat) setLat(mapShell.lat);
    if (mapShell.lon !== lon) setLon(mapShell.lon);
    if (mapShell.lat !== "19.62" || mapShell.lon !== "-99.32") {
      setLocationTouched(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapShell?.lat, mapShell?.lon]);

  // Sprint I2: push currentStep al shell para que ProgressPill lo lea.
  // 1 = no ha tocado ubicación; 2 = ubicación lista, definiendo sistema;
  // 3 = sistema listo, viendo o llenando CFE.
  useEffect(() => {
    if (!mapShell) return;
    const step: 1 | 2 | 3 = !locationTouched ? 1 : !systemTouched ? 2 : 3;
    mapShell.setCurrentStep(step);
  }, [mapShell, locationTouched, systemTouched]);

  // Sprint I6: cuando el CFEReceiptFAB pushea una extracción del recibo
  // CFE al contexto, aplicamos tariff_category + estimated_annual_kwh y
  // limpiamos el pending para evitar re-aplicación. Marca systemTouched
  // para mover el wizard a step 3.
  useEffect(() => {
    if (!mapShell?.pendingReceiptExtraction) return;
    const ext = mapShell.pendingReceiptExtraction as CFEReceiptExtraction;
    if (ext.tariff_category) setTariff(ext.tariff_category);
    if (ext.estimated_annual_kwh != null) {
      setAnnualKwh(ext.estimated_annual_kwh.toFixed(0));
    }
    setSystemTouched(true);
    mapShell.setPendingReceiptExtraction(null);
  }, [mapShell, mapShell?.pendingReceiptExtraction]);

  function handleReceiptConfirm(ext: CFEReceiptExtraction) {
    if (ext.tariff_category) setTariff(ext.tariff_category);
    if (ext.estimated_annual_kwh != null)
      setAnnualKwh(ext.estimated_annual_kwh.toFixed(0));
    setShowUploader(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await postEstimate({
        lat: parseFloat(lat),
        lon: parseFloat(lon),
        capacity_kw: parseFloat(capacity),
        tilt_deg: parseFloat(tilt),
        azimuth_deg: parseFloat(azimuth),
        ...(tariff ? { tariff_category: tariff } : {}),
        ...(annualKwh ? { annual_consumption_kwh: parseFloat(annualKwh) } : {}),
        ...(showFinancial ? { financial: financialFormToApi(financialState) } : {}),
      } as Parameters<typeof postEstimate>[0]);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className={
        inPanel ? "flex flex-col gap-6" : "grid gap-8 lg:grid-cols-2"
      }
    >
      <Card className="border-none shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl font-light tracking-tight">
            {t("card.title")}
          </CardTitle>
          <CardDescription>
            {t("card.description")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Sprint I4: banner discreto cuando se restauró sesión previa. */}
          {restored && (
            <div
              role="status"
              className="-mt-2 mb-4 flex items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50/70 px-3 py-1.5 text-xs"
            >
              <span className="text-amber-900">
                ↻ Restauramos tu última sesión.
              </span>
              <button
                type="button"
                onClick={() => {
                  clearDraft();
                  setRestored(false);
                  setLat("19.62");
                  setLon("-99.32");
                  setCapacity("5");
                  setTilt("20");
                  setAzimuth("180");
                  setTariff("");
                  setAnnualKwh("");
                  setLocationTouched(false);
                  setSystemTouched(false);
                  setResult(null);
                  mapShell?.setLat("19.62");
                  mapShell?.setLon("-99.32");
                  mapShell?.setAzimuth("180");
                  mapShell?.setAreaRecommendation(null);
                }}
                className="font-medium text-amber-900 underline hover:text-amber-700"
              >
                Limpiar
              </button>
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-8">
            <section aria-labelledby="step-1-heading" className="space-y-4">
              <h2
                id="step-1-heading"
                className="border-b pb-2 font-[family-name:var(--font-mono)] text-xs uppercase tracking-widest text-emerald-900"
              >
                {t("steps.location")}
              </h2>
            <div className="space-y-2">
              <Label htmlFor="location-search" className="text-sm">
                {t("search.label")}
              </Label>
              <LocationSearch
                id="location-search"
                onSelect={(r) => {
                  const la = r.lat.toFixed(6);
                  const lo = r.lon.toFixed(6);
                  setLat(la);
                  setLon(lo);
                  setLocationTouched(true);
                  // Sprint H2 + zoom-al-techo (2026-05-31): puntos precisos
                  // (localidad, municipio exacto, geolocalización) vuelan a
                  // zoom 19 (nivel techo, max permitido). Solo el fallback a
                  // nivel estado se queda lejos (12) para ver la zona.
                  if (mapShell) {
                    mapShell.setLat(la);
                    mapShell.setLon(lo);
                    const imprecise =
                      r.centroid_source === "state" ||
                      r.centroid_source === "state_fallback";
                    const targetZoom = imprecise ? 12 : 19;
                    mapShell.flyTo?.(r.lat, r.lon, targetZoom);
                  }
                }}
                placeholder={t("search.placeholder")}
                ariaLabel={t("search.ariaLabel")}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              {(() => {
                // Sprint G6: validación visual coordenadas dentro de México.
                const la = parseFloat(lat);
                const lo = parseFloat(lon);
                const mxBbox = la >= 14.5 && la <= 32.7 && lo >= -118.4 && lo <= -86.7;
                const outOfMx = Number.isFinite(la) && Number.isFinite(lo) && !mxBbox;
                return (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="lat">{t("fields.lat")}</Label>
                      <Input
                        id="lat"
                        value={lat}
                        onChange={(e) => {
                          setLat(e.target.value);
                          mapShell?.setLat(e.target.value);
                          setLocationTouched(true);
                        }}
                        aria-invalid={outOfMx || undefined}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lon">{t("fields.lon")}</Label>
                      <Input
                        id="lon"
                        value={lon}
                        onChange={(e) => {
                          setLon(e.target.value);
                          mapShell?.setLon(e.target.value);
                          setLocationTouched(true);
                        }}
                        aria-invalid={outOfMx || undefined}
                      />
                    </div>
                    {outOfMx && (
                      <p
                        role="alert"
                        className="col-span-2 -mt-1 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900"
                      >
                        {t("validation.outOfMexico")}
                      </p>
                    )}
                  </>
                );
              })()}
            </div>

            {/* Sprint H8: dentro del shell el mini-map se OCULTA — el
                BackgroundMap fullbleed es la única superficie para click +
                dibujo. Fuera del shell (tests, /evaluacion futuro)
                mantenemos el mini-map original. */}
            {!mapShell && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm">{t("map.label")}</Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowMap((s) => !s)}
                    aria-expanded={showMap}
                    aria-controls="location-map"
                  >
                    {showMap ? t("map.hide") : t("map.show")}
                  </Button>
                </div>
                {showMap && (
                  <div id="location-map" className="space-y-2">
                    <MapWrapper
                      lat={parseFloat(lat) || 19.62}
                      lon={parseFloat(lon) || -99.32}
                      onLocationChange={(la, lo) => {
                        setLat(la.toFixed(6));
                        setLon(lo.toFixed(6));
                        setLocationTouched(true);
                      }}
                      drawingEnabled={drawingEnabled}
                      onPolygonComplete={(area_m2) => {
                        const r = recommendFromArea(area_m2);
                        setAreaRecommendation({
                          area_m2: r.area_m2_rounded,
                          panels: r.panels_recommended,
                          kwp: r.capacity_kwp_rounded,
                        });
                      }}
                      onPolygonClear={() => setAreaRecommendation(null)}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground">
                        {t("map.help")}
                      </p>
                      <Button
                        type="button"
                        variant={drawingEnabled ? "secondary" : "ghost"}
                        size="sm"
                        onClick={() => {
                          setDrawingEnabled((v) => !v);
                          if (drawingEnabled) setAreaRecommendation(null);
                        }}
                        aria-pressed={drawingEnabled}
                      >
                        {drawingEnabled ? t("draw.close") : t("draw.start")}
                      </Button>
                    </div>
                    {areaRecommendation && (
                      <div
                        role="status"
                        aria-live="polite"
                        className="rounded-md border border-emerald-200 bg-emerald-50/60 p-3 text-sm"
                      >
                        <p className="font-medium text-emerald-900">
                          {t("draw.recommendation", {
                            area: areaRecommendation.area_m2,
                            panels: areaRecommendation.panels,
                            kwp: areaRecommendation.kwp,
                          })}
                        </p>
                        <p className="mt-1 text-xs text-emerald-800">
                          {t("draw.caveat")}
                        </p>
                        <Button
                          type="button"
                          variant="default"
                          size="sm"
                          className="mt-2"
                          onClick={() => {
                            setCapacity(String(areaRecommendation.kwp));
                          }}
                        >
                          {t("draw.apply")}
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Sprint H8: dentro del shell el dibujo vive sobre el mapa
                fullbleed. Si hay recommendation en el contexto, mostramos
                botón "Aplicar a capacidad" aquí en el form. */}
            {mapShell && mapShell.areaRecommendation && (
              <div
                role="status"
                aria-live="polite"
                className={
                  "space-y-2 rounded-md border p-3 text-sm " +
                  (mapShell.areaRecommendation.warning
                    ? "border-destructive/40 bg-destructive/5"
                    : "border-amber-300 bg-amber-50/80")
                }
              >
                <p className="font-medium text-amber-900">
                  {t("draw.recommendation", {
                    area: mapShell.areaRecommendation.area_m2,
                    panels: mapShell.areaRecommendation.panels,
                    kwp: mapShell.areaRecommendation.kwp,
                  })}
                </p>
                {/* Sprint I3: si el polígono es absurdo (warning), bloqueamos
                    el botón "Aplicar" con mensaje claro. */}
                {mapShell.areaRecommendation.warning ? (
                  <p className="text-xs text-destructive">
                    ⚠ {mapShell.areaRecommendation.warning}
                  </p>
                ) : (
                  <>
                    <p className="text-xs text-amber-800">{t("draw.caveat")}</p>
                    <Button
                      type="button"
                      variant="default"
                      size="sm"
                      onClick={() => {
                        setCapacity(String(mapShell.areaRecommendation!.kwp));
                        setSystemTouched(true);
                      }}
                    >
                      {t("draw.apply")}
                    </Button>
                  </>
                )}
              </div>
            )}
            </section>

            <section
              aria-labelledby="step-2-heading"
              aria-disabled={!locationTouched || undefined}
              className={
                "space-y-4 transition-opacity duration-300 " +
                (locationTouched
                  ? "opacity-100"
                  : "pointer-events-none select-none opacity-40")
              }
            >
              <div className="flex items-center justify-between border-b pb-2">
                <h2
                  id="step-2-heading"
                  className="font-[family-name:var(--font-mono)] text-xs uppercase tracking-widest text-emerald-900"
                >
                  {t("steps.system")}
                </h2>
                {!locationTouched && (
                  <span
                    className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-widest text-muted-foreground"
                    aria-hidden="true"
                  >
                    ↑ ubica tu casa primero
                  </span>
                )}
              </div>
            <div className="space-y-2">
              <Label htmlFor="capacity" className="flex items-center gap-1">
                {t("fields.capacity")}
                <span title={t("hints.capacity")}>
                  <HelpCircle
                    aria-label={t("hints.capacity")}
                    className="size-3.5 text-muted-foreground"
                  />
                </span>
              </Label>
              {(() => {
                const capacityIssue = validateCapacity(parseFloat(capacity));
                return (
                  <>
                    <Input
                      id="capacity"
                      type="number"
                      step="0.5"
                      value={capacity}
                      onChange={(e) => {
                        setCapacity(e.target.value);
                        setSystemTouched(true);
                      }}
                      aria-invalid={
                        capacityIssue?.severity === "error" || undefined
                      }
                      aria-describedby={capacityIssue ? "capacity-issue" : undefined}
                    />
                    {capacityIssue && (
                      <p
                        id="capacity-issue"
                        role="alert"
                        className={
                          "rounded-md border px-3 py-1.5 text-xs " +
                          (capacityIssue.severity === "error"
                            ? "border-destructive/40 bg-destructive/5 text-destructive"
                            : "border-amber-300 bg-amber-50 text-amber-900")
                        }
                      >
                        {capacityIssue.message}
                      </p>
                    )}
                  </>
                );
              })()}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <Label htmlFor="tilt" className="flex items-center gap-1">
                    {t("fields.tilt")}
                    <span title={t("hints.tilt")}>
                      <HelpCircle
                        aria-label={t("hints.tilt")}
                        className="size-3.5 text-muted-foreground"
                      />
                    </span>
                  </Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      // Regla NREL hemisferio norte: tilt ≈ |lat| - 5°
                      const la = parseFloat(lat);
                      if (Number.isFinite(la)) {
                        setTilt(String(Math.max(0, Math.round(Math.abs(la) - 5))));
                      }
                      setAzimuth("180");
                    }}
                  >
                    <Wand2 aria-hidden={true} className="size-3" />
                    {t("optimize.button")}
                  </Button>
                </div>
                <Input
                  id="tilt"
                  type="number"
                  value={tilt}
                  onChange={(e) => {
                    setTilt(e.target.value);
                    setSystemTouched(true);
                  }}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="azimuth" className="flex items-center gap-1">
                  {t("fields.azimuth")}
                  <span title={t("hints.azimuth")}>
                    <HelpCircle
                      aria-label={t("hints.azimuth")}
                      className="size-3.5 text-muted-foreground"
                    />
                  </span>
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="azimuth"
                    type="number"
                    value={azimuth}
                    onChange={(e) => {
                      setAzimuth(e.target.value);
                      mapShell?.setAzimuth(e.target.value);
                      setSystemTouched(true);
                    }}
                    className="flex-1"
                  />
                  <AzimuthCompass
                    value={parseFloat(azimuth) || 0}
                    onChange={(deg) => {
                      const v = String(deg);
                      setAzimuth(v);
                      mapShell?.setAzimuth(v);
                      setSystemTouched(true);
                    }}
                    size={64}
                    className="shrink-0"
                  />
                </div>
              </div>
            </div>

            </section>

            <section
              aria-labelledby="step-3-heading"
              aria-disabled={!systemTouched || undefined}
              className={
                "space-y-4 transition-opacity duration-300 " +
                (systemTouched
                  ? "opacity-100"
                  : "pointer-events-none select-none opacity-40")
              }
            >
              <div className="flex items-center justify-between border-b pb-2">
                <h2
                  id="step-3-heading"
                  className="font-[family-name:var(--font-mono)] text-xs uppercase tracking-widest text-emerald-900"
                >
                  {t("steps.consumption")}
                </h2>
                {!systemTouched && (
                  <span
                    className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-widest text-muted-foreground"
                    aria-hidden="true"
                  >
                    ↑ define el sistema primero
                  </span>
                )}
              </div>

              {/* Sprint G5: CTA primary "Usar mi recibo" up-front antes del form manual. */}
              {!showUploader && (
                <div className="space-y-2 rounded-md border-2 border-emerald-200 bg-emerald-50/40 p-4">
                  <p className="font-medium text-emerald-900">
                    {t("cfe.fastTrackTitle")}
                  </p>
                  <p className="text-sm text-emerald-800/80">
                    {t("cfe.fastTrackBody")}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="default"
                      size="default"
                      onClick={() => setShowUploader(true)}
                    >
                      {t("cfe.useReceipt")}
                    </Button>
                    {/* Sprint K3: dictar por voz. Pushea pendingReceiptExtraction
                        al mismo pipeline que el ReceiptUploader. */}
                    <VoiceCapture />
                  </div>
                </div>
              )}

              {showUploader && (
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowUploader(false)}
                  >
                    {t("cfe.back")}
                  </Button>
                </div>
              )}

              {!showUploader && (
                <div className="space-y-3 rounded-md border bg-muted/20 p-4">
                  <p className="text-xs uppercase tracking-widest text-muted-foreground">
                    {t("cfe.orManual")}
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="tariff" className="text-xs">{t("fields.tariff")}</Label>
                      <Select
                        id="tariff"
                        value={tariff}
                        onChange={(e) => setTariff(e.target.value)}
                      >
                        <option value="">{t("fields.tariffPlaceholder")}</option>
                        {["1","1A","1B","1C","1D","1E","1F","DAC"].map((cat) => (
                          <option key={cat} value={cat}>
                            {t("fields.tariffOption", { category: cat })}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="annual" className="text-xs">{t("fields.annual")}</Label>
                      {(() => {
                        const v = annualKwh ? parseFloat(annualKwh) : 0;
                        const issue = annualKwh ? validateAnnualKwh(v) : null;
                        return (
                          <>
                            <Input
                              id="annual"
                              type="number"
                              placeholder={t("fields.annualPlaceholder")}
                              value={annualKwh}
                              onChange={(e) => setAnnualKwh(e.target.value)}
                              aria-invalid={issue?.severity === "error" || undefined}
                              aria-describedby={issue ? "annual-issue" : undefined}
                            />
                            {issue && (
                              <p
                                id="annual-issue"
                                role="alert"
                                className="mt-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[10px] text-amber-900"
                              >
                                {issue.message}
                              </p>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm">
                    {t("financial.label")}
                  </Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowFinancial((s) => !s)}
                    aria-expanded={showFinancial}
                    aria-controls="financial-form"
                  >
                    {showFinancial ? t("financial.hide") : t("financial.show")}
                  </Button>
                </div>
                {showFinancial && (
                  <div id="financial-form">
                    <FinancialForm
                      values={financialState}
                      onChange={setFinancialState}
                    />
                  </div>
                )}
              </div>
            </section>

            {(() => {
              // Sprint I3: bloquear submit si hay errores duros.
              const issues = validateForm({
                lat: parseFloat(lat),
                lon: parseFloat(lon),
                capacity_kw: parseFloat(capacity),
                tilt_deg: parseFloat(tilt),
                azimuth_deg: parseFloat(azimuth),
                annual_consumption_kwh: annualKwh
                  ? parseFloat(annualKwh)
                  : undefined,
              });
              const blocked = hasBlockingErrors(issues);
              return (
                <Button
                  type="submit"
                  disabled={loading || blocked}
                  size="lg"
                  className="w-full"
                  aria-describedby={blocked ? "submit-blocked" : undefined}
                >
                  {loading ? t("submit.loading") : t("submit.default")}
                </Button>
              );
            })()}
          </form>
        </CardContent>
      </Card>

      <div className="space-y-6">
        {showUploader && (
          <ReceiptUploader onConfirm={handleReceiptConfirm} />
        )}

        {!showUploader && error && (
          <Card className="border-destructive bg-destructive/5">
            <CardContent className="pt-6 text-sm text-destructive">
              {error}
            </CardContent>
          </Card>
        )}

        {!showUploader && !result && !error && (
          <Card className="border-dashed bg-muted/30">
            <CardContent className="flex h-full min-h-[16rem] flex-col items-center justify-center gap-3 pt-6 text-sm text-muted-foreground">
              <span>{t("empty")}</span>
              {mounted && (() => {
                const cap = parseFloat(capacity);
                // Yield promedio MX (kWh/kWp/año). 1700 es central de 1500-1900.
                const yieldKwhPerKwp = 1700;
                if (!Number.isFinite(cap) || cap <= 0) return null;
                const estKwh = Math.round(cap * yieldKwhPerKwp);
                return (
                  <div
                    role="status"
                    aria-live="polite"
                    className="rounded-md border border-amber-200 bg-amber-50/60 px-4 py-2 text-center text-sm"
                  >
                    <div className="font-[family-name:var(--font-mono)] text-3xl font-bold tabular-nums leading-tight text-amber-700">
                      ~{estKwh.toLocaleString("es-MX")}
                    </div>
                    <div className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-widest text-amber-900">
                      kWh / año
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {t("preview.caveat")}
                    </div>
                  </div>
                );
              })()}
            </CardContent>
          </Card>
        )}

        {!showUploader && result && (
          <Card className="border-none shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-2xl font-light tracking-tight">
                <span>{t("result.title")}</span>
                <Badge variant="secondary" className="font-mono">
                  {result.location.lat.toFixed(2)}, {result.location.lon.toFixed(2)}
                </Badge>
              </CardTitle>
              {/* Sprint K1: botón "Guardar este cálculo" + ack banner. */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const saved = saveCalculation(
                      {
                        lat: parseFloat(lat),
                        lon: parseFloat(lon),
                        capacity_kw: parseFloat(capacity),
                        tilt_deg: parseFloat(tilt),
                        azimuth_deg: parseFloat(azimuth),
                        tariff_category: tariff || undefined,
                        annual_consumption_kwh: annualKwh
                          ? parseFloat(annualKwh)
                          : undefined,
                        area_recommendation:
                          mapShell?.areaRecommendation?.warning
                            ? undefined
                            : mapShell?.areaRecommendation
                              ? {
                                  area_m2: mapShell.areaRecommendation.area_m2,
                                  panels: mapShell.areaRecommendation.panels,
                                  kwp: mapShell.areaRecommendation.kwp,
                                }
                              : undefined,
                      },
                      result,
                    );
                    setSavedAck(saved.name);
                  }}
                >
                  <Save className="size-4" aria-hidden="true" />
                  {t("result.saveButton")}
                </Button>
                {savedAck && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800"
                  >
                    <Check className="size-3.5" aria-hidden="true" />
                    <span>
                      {t("result.savedAck", { name: savedAck })}{" "}
                      <Link
                        href="/mis-calculos"
                        prefetch={false}
                        className="ml-1 font-medium underline underline-offset-2"
                      >
                        {t("result.viewSaved")}
                      </Link>
                    </span>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-8">
              {/* Sprint H4: tabs Física | Financiera */}
              <div
                role="tablist"
                aria-label="Vista de resultados"
                className="inline-flex rounded-lg border bg-muted/30 p-0.5"
              >
                {(
                  [
                    { id: "fisica", label: "Física" },
                    { id: "financiera", label: "Financiera" },
                  ] as const
                ).map((tab) => {
                  const active = resultTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-controls={`result-panel-${tab.id}`}
                      onClick={() => setResultTab(tab.id)}
                      className={
                        "rounded-md px-3 py-1.5 text-sm font-medium transition-colors " +
                        (active
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground")
                      }
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {resultTab === "fisica" && (
                <div
                  id="result-panel-fisica"
                  role="tabpanel"
                  aria-labelledby="result-tab-fisica"
                  className="space-y-8"
                >
                  <div>
                    <div className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-widest text-muted-foreground">
                      {t("result.annualGeneration")}
                    </div>
                    {/* H5: jerarquia maxima. El numero ES el resultado. */}
                    <div className="font-[family-name:var(--font-mono)] text-6xl font-bold tabular-nums leading-none text-amber-600">
                      <RollingNumber value={result.pv.annual_kwh} />
                    </div>
                    <div className="mt-2 text-sm text-muted-foreground">{t("result.unitKwh")}</div>
                    <div className="mt-4 flex items-center justify-between">
                      <div className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-widest text-muted-foreground">
                        {result.pv.monthly_kwh && result.pv.monthly_kwh.length === 12
                          ? "Distribución mensual (PVGIS real)"
                          : "Distribución mensual estimada (perfil típico MX)"}
                      </div>
                    </div>
                    <MonthlySparkline
                      annualKwh={result.pv.annual_kwh}
                      monthlyKwh={result.pv.monthly_kwh}
                      width={360}
                      height={64}
                      className="mt-1 w-full"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-6 border-t pt-6">
                    <div>
                      <div className="text-xs uppercase tracking-widest text-muted-foreground">
                        {t("result.specificYield")}
                      </div>
                      <div className="font-[family-name:var(--font-mono)] text-2xl font-medium tabular-nums">
                        <RollingNumber value={result.pv.specific_yield_kwh_per_kw} />
                      </div>
                      <div className="text-xs text-muted-foreground">{t("result.specificYieldUnit")}</div>
                    </div>
                    <div>
                      <div className="text-xs uppercase tracking-widest text-muted-foreground">
                        {t("result.capacityFactor")}
                      </div>
                      <div className="font-[family-name:var(--font-mono)] text-2xl font-medium tabular-nums">
                        {(result.pv.capacity_factor * 100).toFixed(1)}%
                      </div>
                      <div className="text-xs text-muted-foreground">{t("result.capacityFactorUnit")}</div>
                    </div>
                  </div>

                  <div className="border-t pt-6">
                    <div className="text-xs uppercase tracking-widest text-muted-foreground">
                      {t("result.panelsRecommended")}
                    </div>
                    <div className="font-[family-name:var(--font-mono)] text-2xl font-medium tabular-nums">
                      {result.system.panels_recommended}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {t("result.panelsOf", { watts: result.system.panel_watts_assumed })}
                    </div>
                  </div>

                  {/* Sprint I5: Risks & Tips accionables. */}
                  <div className="border-t pt-6">
                    <RisksAndTips
                      result={result}
                      capacity_kw={parseFloat(capacity) || undefined}
                      areaRecommendedKwp={
                        mapShell?.areaRecommendation?.warning
                          ? undefined
                          : mapShell?.areaRecommendation?.kwp
                      }
                    />
                  </div>
                </div>
              )}

              {resultTab === "financiera" && (
                <div
                  id="result-panel-financiera"
                  role="tabpanel"
                  aria-labelledby="result-tab-financiera"
                  className="space-y-6"
                >
                  <div>
                    <div className="text-xs uppercase tracking-widest text-muted-foreground">
                      {t("result.investmentLabel")}
                    </div>
                    <div className="font-[family-name:var(--font-mono)] text-3xl font-medium tabular-nums">
                      ${(result.investment.low_mxn / 1000).toFixed(0)}k–
                      ${(result.investment.high_mxn / 1000).toFixed(0)}k
                    </div>
                    <div className="text-xs text-muted-foreground">{t("result.investmentUnit")}</div>
                  </div>

                  {result.payback && (
                <div className="rounded-md border border-emerald-200 bg-emerald-50/50 p-4">
                  <div className="text-xs uppercase tracking-widest text-emerald-900">
                    {t("result.payback")}
                  </div>
                  <div className="mt-1 font-[family-name:var(--font-mono)] text-2xl font-medium tabular-nums text-emerald-900">
                    {result.payback.payback_years_low.toFixed(1)}–
                    {result.payback.payback_years_high.toFixed(1)} {t("result.paybackYears")}
                  </div>
                  <div className="mt-1 text-xs text-emerald-800/80">
                    {result.payback.note}
                  </div>
                </div>
              )}

              {result.financial && (
                <div className="space-y-3 rounded-md border bg-muted/30 p-4">
                  <div className="text-xs uppercase tracking-widest text-muted-foreground">
                    {t("result.financialTitle")}
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <div className="text-xs text-muted-foreground">NPV</div>
                      <div className="font-[family-name:var(--font-mono)] text-lg font-medium tabular-nums">
                        ${(result.financial.npv_mxn / 1000).toFixed(0)}k
                      </div>
                      <div className="text-[10px] text-muted-foreground">{t("result.financialMxnYear0")}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">IRR</div>
                      <div className="font-[family-name:var(--font-mono)] text-lg font-medium tabular-nums">
                        {result.financial.irr_percent != null
                          ? `${result.financial.irr_percent.toFixed(1)}%`
                          : "—"}
                      </div>
                      <div className="text-[10px] text-muted-foreground">{t("result.financialIrrUnit")}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">{t("result.financialBreakeven")}</div>
                      <div className="font-[family-name:var(--font-mono)] text-lg font-medium tabular-nums">
                        {result.financial.breakeven_year != null
                          ? t("result.financialBreakevenYear", { year: result.financial.breakeven_year })
                          : "—"}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {t("result.financialBreakevenOf", { total: result.financial.system_lifetime_years_used })}
                      </div>
                    </div>
                  </div>
                  <details className="text-xs text-muted-foreground">
                    <summary className="cursor-pointer">{t("result.assumptionsTitle")}</summary>
                    <ul className="mt-2 space-y-0.5 pl-4">
                      <li>{t("result.discountRate")}: {(result.financial.discount_rate_used * 100).toFixed(1)}%</li>
                      <li>{t("result.cfeInflation")}: {(result.financial.electricity_inflation_rate_used * 100).toFixed(1)}%</li>
                      <li>{t("result.lifetime")}: {result.financial.system_lifetime_years_used} {t("result.lifetimeYears")}</li>
                      <li>{t("result.degradation")}: {(result.financial.annual_degradation_used * 100).toFixed(2)}{t("result.degradationPerYear")}</li>
                    </ul>
                    <p className="mt-2">{result.financial.source}</p>
                  </details>
                </div>
              )}

                  {/* Sprint J: simulador "¿Y si...?" — sliders + delta vs original */}
                  <ScenarioSimulator
                    original={result}
                    originalInput={{
                      lat: parseFloat(lat),
                      lon: parseFloat(lon),
                      capacity_kw: parseFloat(capacity),
                      tilt_deg: parseFloat(tilt),
                      azimuth_deg: parseFloat(azimuth),
                      tariff_category: tariff || undefined,
                      annual_consumption_kwh: annualKwh
                        ? parseFloat(annualKwh)
                        : undefined,
                    }}
                  />
                </div>
              )}

              <EstimateDisclaimer />

              <details className="rounded-md bg-muted/30 p-3 text-xs text-muted-foreground">
                <summary className="cursor-pointer font-medium text-foreground">
                  {t("result.whereFromTitle")}
                </summary>
                <div className="mt-2 space-y-1.5 pl-1">
                  <div><span className="font-medium">{t("result.panelsSourceLabel")}:</span> {result.system.source}</div>
                  <div><span className="font-medium">{t("result.investmentSourceLabel")}:</span> {result.investment.source}</div>
                </div>
              </details>

              {result.economics.note && (
                <div className="rounded-md bg-muted/50 p-4 text-xs text-muted-foreground">
                  {result.economics.note}
                </div>
              )}

              <QuoteComparison
                ourEstimate={{
                  capacity_kw:
                    parseFloat(capacity) ||
                    (result.system.panels_recommended *
                      result.system.panel_watts_assumed) /
                      1000,
                  investment_mxn:
                    (result.investment.low_mxn + result.investment.high_mxn) /
                    2,
                  panels: result.system.panels_recommended,
                  payback_years:
                    result.payback != null
                      ? (result.payback.payback_years_low +
                          result.payback.payback_years_high) /
                        2
                      : 0,
                }}
              />

              <LeadForm
                initialCapacityKw={parseFloat(capacity) || undefined}
                initialAnnualKwh={
                  annualKwh ? parseFloat(annualKwh) : undefined
                }
              />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
