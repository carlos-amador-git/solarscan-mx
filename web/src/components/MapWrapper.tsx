"use client";

/**
 * MapWrapper — Sprint B1.
 *
 * Carga `LocationMap` con `next/dynamic({ ssr: false })` para evitar
 * "window is not defined" en SSR. El placeholder mientras carga es
 * un skeleton con la misma altura (280 px) para evitar CLS.
 */
import dynamic from "next/dynamic";

const LocationMap = dynamic(() => import("./LocationMap"), {
  ssr: false,
  loading: () => (
    <div
      className="flex items-center justify-center rounded-md border bg-muted/30 text-sm text-muted-foreground"
      style={{ height: 320 }}
    >
      Cargando mapa…
    </div>
  ),
});

type Props = {
  lat: number;
  lon: number;
  onLocationChange: (lat: number, lon: number) => void;
  drawingEnabled?: boolean;
  onPolygonComplete?: (areaM2: number, geometry: GeoJSON.Polygon) => void;
  onPolygonClear?: () => void;
  registerFlyTo?: (fn: (lat: number, lon: number, zoom?: number) => void) => void;
  height?: number | "fullbleed";
};

export function MapWrapper(props: Props) {
  return <LocationMap {...props} />;
}
