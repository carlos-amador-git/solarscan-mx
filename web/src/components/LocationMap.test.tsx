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
  LayersControl: Object.assign(
    ({ children }: { children: React.ReactNode }) => (
      <div data-testid="layers-control">{children}</div>
    ),
    {
      BaseLayer: ({ name, checked, children }: { name: string; checked: boolean; children: React.ReactNode }) => (
        <div data-testid={`base-layer-${name}`} data-checked={checked}>
          {children}
        </div>
      ),
    },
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

describe("LocationMap (Sprint G1)", () => {
  it("renderiza dos base layers: Satélite (default) + Calles", () => {
    render(<LocationMap lat={19.62} lon={-99.32} onLocationChange={() => {}} />);
    const satellite = screen.getByTestId("base-layer-Satélite");
    const streets = screen.getByTestId("base-layer-Calles");
    expect(satellite).toBeInTheDocument();
    expect(streets).toBeInTheDocument();
    expect(satellite).toHaveAttribute("data-checked", "true");
    expect(streets).toHaveAttribute("data-checked", "false");
  });

  it("incluye ScaleControl en bottomleft (Gemini diagnóstico: referencia de km)", () => {
    render(<LocationMap lat={19.62} lon={-99.32} onLocationChange={() => {}} />);
    const scale = screen.getByTestId("scale-control");
    expect(scale).toHaveAttribute("data-position", "bottomleft");
  });

  it("MapContainer aplica zoom cap (minZoom=5, maxZoom=19) y maxBounds México", () => {
    render(<LocationMap lat={19.62} lon={-99.32} onLocationChange={() => {}} />);
    expect(mapContainerProps.minZoom).toBe(5);
    expect(mapContainerProps.maxZoom).toBe(19);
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
    const tiles = screen.getAllByTestId("tile-layer");
    const urls = tiles.map((t) => t.getAttribute("data-url"));
    expect(urls.some((u) => u?.includes("World_Imagery"))).toBe(true);
    expect(urls.some((u) => u?.includes("openstreetmap"))).toBe(true);
  });
});
