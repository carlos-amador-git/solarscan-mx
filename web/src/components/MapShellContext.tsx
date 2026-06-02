"use client";

/**
 * MapShellContext — Sprint H1.
 *
 * Comparte el estado de la ubicación (lat, lon, action handlers) entre
 * el LocationMap full-bleed que vive en el shell y la EstimatorForm que
 * vive en el panel flotante. Sin esto, tendríamos dos mapas
 * independientes (el del shell + el viejo dentro del form) o tendríamos
 * que pasar drilling props a 5 niveles.
 *
 * Para Sprint H2 (fly-to cinematográfico) el shell expondrá también
 * un `mapRef` que apunte al Leaflet Map para llamar `map.flyTo()`.
 */
import { createContext, useCallback, useContext, useState } from "react";

import type { BaseLayerId } from "@/components/BaseLayerSelector";

/**
 * Recomendación derivada al dibujar el polígono del techo en el mapa.
 * Calculada via @turf/area + heurística 1 kWp ≈ 6 m².
 */
export type AreaRecommendation = {
  area_m2: number;
  panels: number;
  kwp: number;
  /** Sprint I3: si el polígono cae fuera del rango razonable (5-50000 m²)
   *  guardamos el área pero marcamos warning para no auto-aplicar. */
  warning?: string;
};

type MapShellState = {
  lat: string;
  lon: string;
  setLat: (v: string) => void;
  setLon: (v: string) => void;
  /** Centra el mapa con animación. Lo registra el LocationMap. */
  flyTo: ((lat: number, lon: number, zoom?: number) => void) | null;
  setFlyTo: (fn: (lat: number, lon: number, zoom?: number) => void) => void;
  /** Azimuth para dibujar la flecha sobre el mapa (Sprint H2). */
  azimuth: string;
  setAzimuth: (v: string) => void;
  /** Modo dibujo polígono del techo activo (Sprint H8). */
  drawingEnabled: boolean;
  setDrawingEnabled: (v: boolean) => void;
  /** Última recomendación al cerrar el polígono (Sprint H8). null = sin polígono. */
  areaRecommendation: AreaRecommendation | null;
  setAreaRecommendation: (v: AreaRecommendation | null) => void;
  /** Capa base activa del mapa (redesign 2026-05-31). Default satélite. */
  baseLayer: BaseLayerId;
  setBaseLayer: (v: BaseLayerId) => void;
  /** Lado del panel principal (clon agro 2026-06-01): se reubica al lado
   *  OPUESTO de donde está el techo en el mapa para no taparlo. Lo calcula
   *  LocationMap al hacer click/seleccionar (clickPoint.x > ancho/2 → left). */
  panelSide: "left" | "right";
  setPanelSide: (v: "left" | "right") => void;
  /** Panel abierto/colapsado (toggle con chevron, como agro). */
  panelOpen: boolean;
  setPanelOpen: (v: boolean) => void;
  /** Paso actual del wizard (Sprint I2). 1=ubicación, 2=sistema, 3=consumo CFE.
   *  EstimatorForm escribe vía useEffect cuando cambian touched flags;
   *  ProgressPill lee para renderizar el chip flotante. */
  currentStep: 1 | 2 | 3;
  setCurrentStep: (v: 1 | 2 | 3) => void;
  /** Sprint I6: extracción del recibo CFE pushed desde el CFEReceiptFAB
   *  para que EstimatorForm aplique tariff_category + estimated_annual_kwh.
   *  Se limpia (null) tras aplicarse para evitar re-aplicación. */
  pendingReceiptExtraction: unknown | null;
  setPendingReceiptExtraction: (v: unknown | null) => void;
};

const MapShellCtx = createContext<MapShellState | null>(null);

export function useMapShell(): MapShellState {
  const ctx = useContext(MapShellCtx);
  if (!ctx) {
    throw new Error("useMapShell debe usarse dentro de <MapShellProvider>");
  }
  return ctx;
}

/**
 * Variante no estricta: devuelve null si no hay provider. Permite que
 * componentes (como EstimatorForm) funcionen tanto dentro como fuera
 * del shell sin romper el render — útil para tests y reutilización
 * fuera del flujo Map-First.
 */
export function useOptionalMapShell(): MapShellState | null {
  return useContext(MapShellCtx);
}

export function MapShellProvider({
  initialLat = "19.62",
  initialLon = "-99.32",
  initialAzimuth = "180",
  children,
}: {
  initialLat?: string;
  initialLon?: string;
  initialAzimuth?: string;
  children: React.ReactNode;
}) {
  const [lat, setLat] = useState(initialLat);
  const [lon, setLon] = useState(initialLon);
  const [azimuth, setAzimuth] = useState(initialAzimuth);
  const [flyTo, setFlyToState] = useState<MapShellState["flyTo"]>(null);
  const [drawingEnabled, setDrawingEnabled] = useState(false);
  const [areaRecommendation, setAreaRecommendation] =
    useState<AreaRecommendation | null>(null);
  const [baseLayer, setBaseLayer] = useState<BaseLayerId>("satellite");
  const [panelSide, setPanelSide] = useState<"left" | "right">("left");
  const [panelOpen, setPanelOpen] = useState(true);
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [pendingReceiptExtraction, setPendingReceiptExtraction] =
    useState<unknown | null>(null);

  const setFlyTo = useCallback(
    (fn: (lat: number, lon: number, zoom?: number) => void) => {
      // Usamos setState con función para forzar React a guardar la
      // función (sin función, useState la INVOCA).
      setFlyToState(() => fn);
    },
    [],
  );

  return (
    <MapShellCtx.Provider
      value={{
        lat,
        lon,
        setLat,
        setLon,
        flyTo,
        setFlyTo,
        azimuth,
        setAzimuth,
        drawingEnabled,
        setDrawingEnabled,
        areaRecommendation,
        setAreaRecommendation,
        baseLayer,
        setBaseLayer,
        panelSide,
        setPanelSide,
        panelOpen,
        setPanelOpen,
        currentStep,
        setCurrentStep,
        pendingReceiptExtraction,
        setPendingReceiptExtraction,
      }}
    >
      {children}
    </MapShellCtx.Provider>
  );
}
