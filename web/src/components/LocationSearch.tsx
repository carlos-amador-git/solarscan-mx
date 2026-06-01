"use client";

/**
 * LocationSearch — Sprint G2.
 *
 * Buscador de municipio/estado con autocompletado debounced que
 * resuelve a (lat, lon) + nombre. Reemplaza el preset hardcoded
 * "Nicolás Romero" y resuelve la fricción de fricción Gemini:
 * "el usuario piensa en su calle, no en coordenadas WGS84".
 *
 * Comportamiento:
 *   1. Input con debounce 300ms → fetch /v1/geo/search?q=...
 *   2. Lista dropdown de hasta 10 resultados, click → onSelect(lat,lon).
 *   3. AbortController cancela requests en flight si el usuario sigue
 *      escribiendo.
 *   4. Indicador visual de "state_fallback" (municipio con centroide
 *      heredado del estado → el usuario debe refinar con click).
 */
import { LoaderCircle, LocateFixed } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { type GeoSearchResult, geoSearch } from "@/lib/api";
import { useGeolocation } from "@/hooks/useGeolocation";
import { validateLatLon } from "@/lib/validation";

type Props = {
  onSelect: (result: GeoSearchResult) => void;
  placeholder?: string;
  ariaLabel?: string;
  /** id del input — para asociar un <Label htmlFor> externo (a11y). */
  id?: string;
};

export function LocationSearch({ onSelect, placeholder, ariaLabel, id }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeoSearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Geolocalización del navegador (portado de agrorentable). Complementa la
  // búsqueda por estado/municipio/localidad: detecta dónde está el usuario.
  // En éxito (dentro de México) reusa el wiring existente vía onSelect.
  const geo = useGeolocation();
  const [geoMsg, setGeoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (geo.latitude == null || geo.longitude == null) return;
    const lat = geo.latitude;
    const lon = geo.longitude;
    if (!validateLatLon(lat, lon)) {
      setGeoMsg("Tu ubicación está fuera de México continental.");
      return;
    }
    setGeoMsg(null);
    setQuery("Mi ubicación");
    onSelect({
      full_name: "Mi ubicación",
      lat,
      lon,
      state_key: "",
      state_name: "",
      mun_key: "",
      mun_name: "",
      centroid_source: "geolocation",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo.latitude, geo.longitude]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      setOpen(false);
      return;
    }
    const t = setTimeout(async () => {
      // Cancelar request previo si seguía abierto.
      abortRef.current?.abort();
      const ctl = new AbortController();
      abortRef.current = ctl;
      try {
        setError(null);
        const r = await geoSearch(query, 10, ctl.signal);
        if (!ctl.signal.aborted) {
          setResults(r);
          setOpen(true);
        }
      } catch (e) {
        if (e instanceof Error && e.name !== "AbortError") {
          setError(e.message);
          setOpen(false);
        }
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const handleSelect = (r: GeoSearchResult) => {
    onSelect(r);
    setQuery(r.full_name);
    setOpen(false);
  };

  return (
    <div className="relative">
      <Input
        id={id}
        role="combobox"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => results.length > 0 && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={placeholder ?? "Busca por municipio o estado…"}
        aria-label={id ? undefined : (ariaLabel ?? "Buscar localidad")}
        aria-autocomplete="list"
        aria-controls="location-search-listbox"
        aria-expanded={open}
      />

      {/* Geolocalización: complementa la búsqueda por nombre. */}
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setGeoMsg(null);
            geo.requestLocation();
          }}
          disabled={geo.loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-background/80 px-3 py-1.5 text-xs font-medium text-foreground shadow-sm transition-colors hover:bg-muted disabled:opacity-60"
        >
          {geo.loading ? (
            <LoaderCircle aria-hidden className="size-3.5 animate-spin" />
          ) : (
            <LocateFixed aria-hidden className="size-3.5 text-primary" />
          )}
          {geo.loading ? "Localizando…" : "Usar mi ubicación"}
        </button>
      </div>
      {(geo.error || geoMsg) && (
        <p
          role="status"
          aria-live="polite"
          className="mt-1.5 text-xs text-destructive"
        >
          {geoMsg ?? geo.error}
        </p>
      )}

      {open && results.length > 0 && (
        <ul
          id="location-search-listbox"
          role="listbox"
          className="absolute z-50 mt-1 max-h-72 w-full overflow-auto rounded-md border bg-background shadow-lg"
        >
          {results.map((r) => {
            // Solo el centroide a nivel estado es impreciso. Municipio y
            // localidad ubican bien; localidad es el punto más exacto.
            const fallback =
              r.centroid_source === "state" ||
              r.centroid_source === "state_fallback";
            return (
              <li
                key={`${r.state_key}-${r.mun_key}-${r.loc_key ?? ""}`}
                role="option"
                aria-selected={false}
                onMouseDown={() => handleSelect(r)}
                className="cursor-pointer px-3 py-2 text-sm hover:bg-muted"
              >
                <div className="font-medium">{r.full_name}</div>
                {fallback && (
                  <div className="mt-0.5 text-xs text-amber-700">
                    Centro a nivel estado · refina el punto exacto en el mapa
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {error && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
