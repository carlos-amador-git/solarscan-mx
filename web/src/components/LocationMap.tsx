"use client";

/**
 * LocationMap — Sprint B1 (refactor Sprint G1).
 *
 * Mapa interactivo Leaflet centrado en México. El usuario hace click en
 * cualquier punto y `onLocationChange` recibe lat/lon. El marker sigue
 * al último click.
 *
 * Sprint G1 (2026-05-17) añade:
 *   - Tile layer dual: Esri World Imagery (satelital) + OSM, toggle.
 *     Razón: el usuario necesita VER su techo para validar el punto,
 *     no solo una capa política gris.
 *   - Cap de zoom: minZoom=5 (bbox MX visible), maxZoom=19 (calle).
 *   - maxBounds + maxBoundsViscosity=1.0: no se puede arrastrar fuera
 *     de México continental.
 *   - ScaleControl bottomleft: referencia de km.
 *   - scrollWheelZoom=true: era false, causaba fricción.
 *
 * Nota técnica: `react-leaflet` rompe en SSR (depende del DOM `window`).
 * Por eso este archivo NO se importa directamente — se carga vía
 * `next/dynamic({ ssr: false })` desde `MapWrapper.tsx`.
 *
 * Tiles:
 *   - OpenStreetMap (CC-BY-SA), atribución obligatoria, sin API key.
 *   - Esri World Imagery (sin API key, atribución obligatoria).
 *     Política: https://www.esri.com/en-us/legal/terms/data-attributions
 */
import "leaflet/dist/leaflet.css";
import dynamic from "next/dynamic";
import {
  MapContainer,
  Marker,
  ScaleControl,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import { useEffect } from "react";

import { BASE_LAYERS, type BaseLayerId } from "@/components/BaseLayerSelector";

// DrawLayer importa leaflet-draw (~35 kB) — lazy, solo cuando draw=true.
const DrawLayer = dynamic(() => import("./DrawLayer"), { ssr: false });

// Workaround Leaflet+webpack: el default marker icon usa rutas relativas que
// no resuelve Next.js. Servimos los 3 PNG desde public/leaflet/ (self-hosted
// para no depender de CDN externa — copiados de node_modules/leaflet/dist/
// images en Sprint C4).
const DEFAULT_ICON = L.icon({
  iconUrl: "/leaflet/marker-icon.png",
  iconRetinaUrl: "/leaflet/marker-icon-2x.png",
  shadowUrl: "/leaflet/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

// Bbox de México continental, alineado con `src/solarscan_mx/detection/bbox.py`.
// El maxBounds incluye un padding pequeño para que el borde no quede atrapado.
const MEXICO_BOUNDS: L.LatLngBoundsExpression = [
  [14.5, -118.4], // SW corner (Chiapas / Pacífico)
  [32.7, -86.7], // NE corner (Sonora / Quintana Roo)
];

type Props = {
  lat: number;
  lon: number;
  onLocationChange: (lat: number, lon: number) => void;
  /** Sprint G3: activa leaflet-draw para que el usuario marque el polígono del techo. */
  drawingEnabled?: boolean;
  /** Sprint G3: invocado cuando el usuario completa un polígono. */
  onPolygonComplete?: (areaM2: number, geometry: GeoJSON.Polygon) => void;
  /** Sprint G3: invocado cuando el usuario elimina el polígono. */
  onPolygonClear?: () => void;
  /** Sprint H1: registrar fn flyTo en el shell para que LocationSearch lo invoque. */
  registerFlyTo?: (fn: (lat: number, lon: number, zoom?: number) => void) => void;
  /** Sprint H1: altura del contenedor. Default 320px, "fullbleed" usa 100%. */
  height?: number | "fullbleed";
  /** Redesign 2026-05-31: capa base activa (controlada desde el shell).
   *  Default satélite — el usuario necesita ver su techo. */
  baseLayer?: BaseLayerId;
  /** Clon agro 2026-06-01: al hacer click reportamos a qué lado debe ir el
   *  panel (opuesto al click) para no tapar el techo. */
  onSideChange?: (side: "left" | "right") => void;
};

function ClickHandler({
  onLocationChange,
  onSideChange,
}: Pick<Props, "onLocationChange" | "onSideChange">) {
  const map = useMapEvents({
    click(e) {
      onLocationChange(e.latlng.lat, e.latlng.lng);
      // Lógica idéntica a agrorentable (GeoMapPage): si clicas en la mitad
      // derecha del mapa, el panel va a la izquierda, y viceversa.
      if (onSideChange) {
        const pt = map.latLngToContainerPoint(e.latlng);
        onSideChange(pt.x > map.getSize().x / 2 ? "left" : "right");
      }
    },
  });
  return null;
}

function MarkerWithRefresh({ lat, lon }: Pick<Props, "lat" | "lon">) {
  // Re-render del marker cuando cambian las coords (e.g. preset click).
  useEffect(() => {
    // Forzar al marker a moverse — react-leaflet ya lo maneja via key.
  }, [lat, lon]);
  return <Marker position={[lat, lon]} icon={DEFAULT_ICON} />;
}

function FlyToRegistrar({
  register,
}: {
  register?: (fn: (lat: number, lon: number, zoom?: number) => void) => void;
}) {
  const map = useMap();
  useEffect(() => {
    if (!register) return;
    register((lat: number, lon: number, zoom?: number) => {
      map.flyTo([lat, lon], zoom ?? 20, { animate: true, duration: 1.4 });
    });
  }, [map, register]);
  return null;
}

export default function LocationMap({
  lat,
  lon,
  onLocationChange,
  drawingEnabled = false,
  onPolygonComplete,
  onPolygonClear,
  registerFlyTo,
  height = 320,
  baseLayer = "satellite",
  onSideChange,
}: Props) {
  // Capa base controlada desde el shell (BaseLayerSelector flotante).
  const layer =
    BASE_LAYERS.find((l) => l.id === baseLayer) ?? BASE_LAYERS[0];

  const containerStyle: React.CSSProperties =
    height === "fullbleed"
      ? { height: "100%", width: "100%" }
      : { height };

  const wrapperClass =
    height === "fullbleed"
      ? "h-full w-full"
      : "overflow-hidden rounded-md border";

  return (
    <div className={wrapperClass} style={containerStyle}>
      <MapContainer
        center={[lat, lon]}
        zoom={13}
        minZoom={5}
        maxZoom={21}
        maxBounds={MEXICO_BOUNDS}
        maxBoundsViscosity={1.0}
        style={{ height: "100%", width: "100%" }}
        scrollWheelZoom={true}
      >
        <TileLayer
          key={layer.id}
          attribution={layer.attribution}
          url={layer.url}
          // maxNativeZoom = último zoom con tiles reales del proveedor;
          // maxZoom=21 deja que Leaflet haga overzoom (escala el tile) para
          // acercarse más al techo aunque el proveedor no tenga z20/21.
          maxNativeZoom={layer.maxZoom}
          maxZoom={21}
        />
        <ScaleControl position="bottomleft" imperial={false} />
        <MarkerWithRefresh key={`${lat}-${lon}`} lat={lat} lon={lon} />
        <ClickHandler
          onLocationChange={onLocationChange}
          onSideChange={onSideChange}
        />
        <FlyToRegistrar register={registerFlyTo} />
        {drawingEnabled && onPolygonComplete && (
          <DrawLayer
            onPolygonComplete={onPolygonComplete}
            onPolygonClear={onPolygonClear}
          />
        )}
      </MapContainer>
    </div>
  );
}
