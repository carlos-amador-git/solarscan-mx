"use client";

/**
 * useGeolocation — obtiene la ubicación del navegador.
 *
 * Portado de agrorentable-geosuite (`hooks/geo/useGeolocation`) — el usuario
 * señaló que ya teníamos esa lógica de ubicación y no se estaba aprovechando.
 * Maneja permisos, timeout y errores con mensajes en español.
 */
import { useCallback, useState } from "react";

type GeolocationState = {
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  loading: boolean;
  error: string | null;
};

export type UseGeolocationReturn = GeolocationState & {
  requestLocation: () => void;
  clearError: () => void;
};

export function useGeolocation(): UseGeolocationReturn {
  const [state, setState] = useState<GeolocationState>({
    latitude: null,
    longitude: null,
    accuracy: null,
    loading: false,
    error: null,
  });

  const requestLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setState((p) => ({
        ...p,
        error: "Tu navegador no soporta geolocalización",
      }));
      return;
    }
    setState((p) => ({ ...p, loading: true, error: null }));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setState({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          loading: false,
          error: null,
        });
      },
      (err) => {
        let msg = "No se pudo obtener tu ubicación";
        switch (err.code) {
          case err.PERMISSION_DENIED:
            msg = "Permiso de ubicación denegado";
            break;
          case err.POSITION_UNAVAILABLE:
            msg = "Ubicación no disponible";
            break;
          case err.TIMEOUT:
            msg = "Tiempo de espera agotado";
            break;
        }
        setState((p) => ({ ...p, loading: false, error: msg }));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }, []);

  const clearError = useCallback(
    () => setState((p) => ({ ...p, error: null })),
    [],
  );

  return { ...state, requestLocation, clearError };
}
