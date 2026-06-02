/**
 * LocationMap — tests Sprint G1.
 *
 * Vitest + jsdom no puede renderizar Leaflet completo (requiere DOM
 * `getBoundingClientRect`, Canvas, etc.), así que estos tests son de
 * smoke + props pasing, no de comportamiento visual real del mapa.
 *
 * Los tests E2E (`web/e2e/full-flow.spec.ts`) cubren el render real
 * vía Playwright con browser real.
 */
import { describe, expect, it, vi } from "vitest";

// Mock react-leaflet completo: en jsdom las funciones que tocan DOM
// real (computeBounds, attachLayers) explotan. Capturamos las props
// que pasamos al MapContainer para asertarlas.
const mapContainerProps: Record<string, unknown> = {};

vi.mock("react-leaflet", () => ({
  MapContainer: (props: Record<string, unknown>) => {
    Object.assign(mapContainerProps, props);
    return <div data-testid="map-container">{props.children as React.ReactNode}</div>;
  },
  TileLayer: (props: Record<string, unknown>) => (
    <div data-testid="tile-layer" data-url={props.url as string} data-max-zoom={props.maxZoom as number} />
  ),
  Marker: () => <div data-testid="marker" />,
  ScaleControl: (props: Record<string, unknown>) => (
    <div data-testid="scale-control" data-position={props.position as string} />
  ),
  useMapEvents: () => null,
  useMap: () => ({ flyTo: () => undefined }),
}));

vi.mock("leaflet", () => ({
  default: {
    icon: vi.fn(() => ({})),
  },
}));

import { render, screen } from "@testing-library/react";

import LocationMap from "./LocationMap";

describe("LocationMap (Sprint G1 · redesign 2026-05-31)", () => {
  it("default renderiza la capa satelital (Esri) — el usuario necesita ver su techo", () => {
    render(<LocationMap lat={19.62} lon={-99.32} onLocationChange={() => {}} />);
    const tiles = screen.getAllByTestId("tile-layer");
    const urls = tiles.map((t) => t.getAttribute("data-url"));
    expect(urls.some((u) => u?.includes("World_Imagery"))).toBe(true);
  });

  it("baseLayer controlada: 'streets' renderiza OSM, 'dark' renderiza Carto", () => {
    const { rerender } = render(
      <LocationMap
        lat={19.62}
        lon={-99.32}
        onLocationChange={() => {}}
        baseLayer="streets"
      />,
    );
    expect(
      screen.getByTestId("tile-layer").getAttribute("data-url"),
    ).toContain("openstreetmap");
    rerender(
      <LocationMap
        lat={19.62}
        lon={-99.32}
        onLocationChange={() => {}}
        baseLayer="dark"
      />,
    );
    expect(
      screen.getByTestId("tile-layer").getAttribute("data-url"),
    ).toContain("cartocdn");
  });

  it("incluye ScaleControl en bottomleft (Gemini diagnóstico: referencia de km)", () => {
    render(<LocationMap lat={19.62} lon={-99.32} onLocationChange={() => {}} />);
    const scale = screen.getByTestId("scale-control");
    expect(scale).toHaveAttribute("data-position", "bottomleft");
  });

  it("MapContainer aplica zoom cap (minZoom=5, maxZoom=21 overzoom) y maxBounds México", () => {
    render(<LocationMap lat={19.62} lon={-99.32} onLocationChange={() => {}} />);
    expect(mapContainerProps.minZoom).toBe(5);
    // maxZoom=21 permite overzoom (escala tiles) para acercarse más al techo.
    expect(mapContainerProps.maxZoom).toBe(21);
    expect(mapContainerProps.maxBoundsViscosity).toBe(1.0);
    const bounds = mapContainerProps.maxBounds as number[][];
    // SW: 14.5°N, -118.4°W (Chiapas/Pacífico). NE: 32.7°N, -86.7°W.
    expect(bounds[0][0]).toBeCloseTo(14.5);
    expect(bounds[0][1]).toBeCloseTo(-118.4);
    expect(bounds[1][0]).toBeCloseTo(32.7);
    expect(bounds[1][1]).toBeCloseTo(-86.7);
  });

  it("scrollWheelZoom habilitado (Sprint G1 — antes estaba false)", () => {
    render(<LocationMap lat={19.62} lon={-99.32} onLocationChange={() => {}} />);
    expect(mapContainerProps.scrollWheelZoom).toBe(true);
  });

  it("tile layer satelital apunta a Esri ArcGIS World Imagery", () => {
    render(<LocationMap lat={19.62} lon={-99.32} onLocationChange={() => {}} />);
    const url = screen.getByTestId("tile-layer").getAttribute("data-url");
    expect(url).toContain("World_Imagery");
  });
});
