"use client";

/**
 * DrawLayer — Sprint G3.
 *
 * Capa lazy-loaded de leaflet-draw para que el usuario dibuje el polígono
 * de su techo sobre el mapa satelital. El módulo `leaflet-draw` (~35 kB
 * gzip) NO se incluye en el bundle inicial — Webpack lo emite como chunk
 * separado vía dynamic `import()` dentro del `useEffect`.
 *
 * Comportamiento:
 *   - Activa el draw toolbar dentro del mapa parent (vía `useMap`).
 *   - Cuando el usuario completa un polígono, calcula su área con
 *     `@turf/area` (también lazy) y emite (area_m2, geojson).
 *   - Solo se permite UN polígono a la vez — al dibujar uno nuevo se
 *     borra el anterior.
 *
 * Localización: leaflet-draw v1.x tiene `L.drawLocal` que sobreescribimos
 * con strings en español. Portado de agrorentable-geosuite.
 */
import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";

type Props = {
  onPolygonComplete: (areaM2: number, geometry: GeoJSON.Polygon) => void;
  onPolygonClear?: () => void;
};

export default function DrawLayer({ onPolygonComplete, onPolygonClear }: Props) {
  const map = useMap();
  const handlerRef = useRef({ onPolygonComplete, onPolygonClear });
  handlerRef.current = { onPolygonComplete, onPolygonClear };

  useEffect(() => {
    let isMounted = true;
    let cleanup: () => void = () => {};

    (async () => {
      // Import dinámico — chunks separados que solo cargan al activar dibujo.
      // Webpack: webpackChunkName comentado para hacerlo aún más visible
      // en el bundle analyzer.
      const [{ default: L }, turfAreaMod] = await Promise.all([
        import(/* webpackChunkName: "leaflet" */ "leaflet"),
        import(/* webpackChunkName: "turf-area" */ "@turf/area"),
      ]);
      await import(/* webpackChunkName: "leaflet-draw" */ "leaflet-draw");
      // @ts-expect-error — CSS side-effect import sin declaración TS
      await import(/* webpackChunkName: "leaflet-draw" */ "leaflet-draw/dist/leaflet.draw.css");

      if (!isMounted) return;

      const area = (turfAreaMod as { default: (g: unknown) => number }).default
        ?? (turfAreaMod as unknown as (g: unknown) => number);

      // Localización ES — sobreescribe etiquetas del toolbar.
      const drawLocal = (L as unknown as { drawLocal: Record<string, unknown> }).drawLocal;
      if (drawLocal && (drawLocal.draw as Record<string, Record<string, unknown>>)) {
        const draw = drawLocal.draw as Record<string, Record<string, unknown>>;
        (draw.toolbar as Record<string, unknown>).actions = { title: "Cancelar", text: "Cancelar" };
        (draw.toolbar as Record<string, unknown>).finish = { title: "Terminar", text: "Terminar" };
        (draw.toolbar as Record<string, unknown>).undo = { title: "Deshacer último", text: "Deshacer" };
        (draw.toolbar as { buttons: Record<string, string> }).buttons = {
          polygon: "Dibujar polígono del techo",
          rectangle: "Dibujar rectángulo del techo",
        } as Record<string, string>;
        (draw.handlers as Record<string, Record<string, string | Record<string, string>>>).polygon = {
          tooltip: { start: "Haz click para empezar el polígono.", cont: "Click para añadir vértice.", end: "Click el primer punto para cerrar." },
          error: "<strong>Error:</strong> el polígono no puede cruzarse a sí mismo.",
        };
      }

      const drawnItems = new (L as unknown as { FeatureGroup: new () => unknown }).FeatureGroup();
      (map as unknown as { addLayer: (l: unknown) => void }).addLayer(drawnItems);

      const drawControl = new ((L as unknown as { Control: { Draw: new (opts: unknown) => unknown } }).Control.Draw)({
        position: "topleft",
        draw: {
          polygon: { showArea: false, allowIntersection: false },
          rectangle: { showArea: false },
          polyline: false,
          circle: false,
          marker: false,
          circlemarker: false,
        },
        edit: {
          featureGroup: drawnItems,
          remove: true,
        },
      });
      (map as unknown as { addControl: (c: unknown) => void }).addControl(drawControl);

      const CREATED = ((L as unknown as { Draw: { Event: { CREATED: string; DELETED: string } } }).Draw).Event.CREATED;
      const DELETED = ((L as unknown as { Draw: { Event: { CREATED: string; DELETED: string } } }).Draw).Event.DELETED;

      const onCreated = (e: { layer: unknown }) => {
        const fg = drawnItems as unknown as { clearLayers: () => void; addLayer: (l: unknown) => void };
        // Solo un polígono: limpia el anterior si existe.
        fg.clearLayers();
        fg.addLayer(e.layer);
        const feature = (e.layer as { toGeoJSON: () => GeoJSON.Feature<GeoJSON.Polygon> }).toGeoJSON();
        const areaM2 = area(feature);
        handlerRef.current.onPolygonComplete(areaM2, feature.geometry);
      };

      const onDeleted = () => {
        handlerRef.current.onPolygonClear?.();
      };

      (map as unknown as { on: (ev: string, h: (e: { layer: unknown }) => void) => void }).on(CREATED, onCreated);
      (map as unknown as { on: (ev: string, h: () => void) => void }).on(DELETED, onDeleted);

      // Sprint H8: auto-start polygon mode al montar. Antes el usuario
      // tenía que hacer 2 clicks (botón → icono toolbar). Con auto-start,
      // un solo click activa el dibujo directo.
      // Guardamos la ref del handler para disable()-arlo al cancelar: si queda
      // enabled, los vértices a medio dibujar quedan pegados al mapa (bug
      // 2026-06-01 "cancelar no cancela").
      let polyHandler: { enable: () => void; disable: () => void } | null = null;
      try {
        polyHandler = new (L as unknown as {
          Draw: { Polygon: new (map: unknown, opts: unknown) => { enable: () => void; disable: () => void } };
        }).Draw.Polygon(map, {
          showArea: false,
          allowIntersection: false,
        });
        polyHandler.enable();
      } catch (e) {
        // Si no se pudo auto-start, queda el toolbar manual como fallback.
        console.warn("[DrawLayer] auto-start polygon failed:", e);
      }

      cleanup = () => {
        // 1. Desactivar el handler en curso (borra vértices a medias).
        try {
          polyHandler?.disable();
        } catch {
          /* no-op */
        }
        (map as unknown as { off: (ev: string, h: unknown) => void }).off(CREATED, onCreated as unknown);
        (map as unknown as { off: (ev: string, h: unknown) => void }).off(DELETED, onDeleted as unknown);
        // 2. Vaciar el FeatureGroup (borra el polígono ya completado).
        try {
          (drawnItems as unknown as { clearLayers: () => void }).clearLayers();
        } catch {
          /* no-op */
        }
        (map as unknown as { removeControl: (c: unknown) => void }).removeControl(drawControl);
        (map as unknown as { removeLayer: (l: unknown) => void }).removeLayer(drawnItems);
      };
    })();

    return () => {
      isMounted = false;
      cleanup();
    };
  }, [map]);

  return null;
}
