"use client";

/**
 * LocationMap — Sprint B1.
 *
 * Mapa interactivo Leaflet centrado en México. El usuario hace click en
 * cualquier punto y `onLocationChange` recibe lat/lon. El marker sigue
 * al último click.
 *
 * Nota técnica: `react-leaflet` rompe en SSR (depende del DOM `window`).
 * Por eso este archivo NO se importa directamente — se carga vía
 * `next/dynamic({ ssr: false })` desde `MapWrapper.tsx`. Mantener este
 * patrón si se agregan más capas.
 *
 * Tiles: OpenStreetMap (CC-BY-SA), atribución obligatoria. No requiere
 * API key y respeta el ethos open source del proyecto.
 */
import "leaflet/dist/leaflet.css";
import { MapContainer, Marker, TileLayer, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { useEffect } from "react";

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

type Props = {
  lat: number;
  lon: number;
  onLocationChange: (lat: number, lon: number) => void;
};

function ClickHandler({
  onLocationChange,
}: Pick<Props, "onLocationChange">) {
  useMapEvents({
    click(e) {
      onLocationChange(e.latlng.lat, e.latlng.lng);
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

export default function LocationMap({ lat, lon, onLocationChange }: Props) {
  return (
    <div className="overflow-hidden rounded-md border" style={{ height: 280 }}>
      <MapContainer
        center={[lat, lon]}
        zoom={13}
        style={{ height: "100%", width: "100%" }}
        scrollWheelZoom={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MarkerWithRefresh key={`${lat}-${lon}`} lat={lat} lon={lon} />
        <ClickHandler onLocationChange={onLocationChange} />
      </MapContainer>
    </div>
  );
}
