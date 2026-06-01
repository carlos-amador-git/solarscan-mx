/**
 * useGeolocation — tests (feature ubicación, portado de agrorentable).
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useGeolocation } from "./useGeolocation";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubGeolocation(impl: Partial<Geolocation>) {
  vi.stubGlobal("navigator", { geolocation: impl });
}

describe("useGeolocation", () => {
  it("éxito: expone lat/lon de getCurrentPosition", async () => {
    stubGeolocation({
      getCurrentPosition: (success) =>
        success({
          coords: { latitude: 19.43, longitude: -99.13, accuracy: 10 },
        } as GeolocationPosition),
    });
    const { result } = renderHook(() => useGeolocation());
    act(() => result.current.requestLocation());
    await waitFor(() => expect(result.current.latitude).toBe(19.43));
    expect(result.current.longitude).toBe(-99.13);
    expect(result.current.error).toBeNull();
  });

  it("permiso denegado: setea mensaje de error en español", async () => {
    stubGeolocation({
      getCurrentPosition: (_s, error) =>
        error?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError),
    });
    const { result } = renderHook(() => useGeolocation());
    act(() => result.current.requestLocation());
    await waitFor(() =>
      expect(result.current.error).toMatch(/denegado/i),
    );
    expect(result.current.latitude).toBeNull();
  });

  it("navegador sin soporte: error claro", () => {
    vi.stubGlobal("navigator", {});
    const { result } = renderHook(() => useGeolocation());
    act(() => result.current.requestLocation());
    expect(result.current.error).toMatch(/no soporta/i);
  });
});
