"use client";

/**
 * BaseLayerSelector — Sprint redesign home (2026-05-31).
 *
 * Selector flotante de capa base del mapa, inspirado en el tratamiento de
 * agrorentable-geosuite (`maps/panels/BaseLayerSelector`): pastilla con blur,
 * botones icono+label, estado activo con ring. Adaptado al stack de solarscan
 * (lucide-react + tokens Tailwind del proyecto) en vez de emojis.
 *
 * Para solar el default es Satélite: el usuario necesita VER su techo.
 */
import { Map as MapIcon, Moon, Mountain, Satellite } from "lucide-react";

export type BaseLayerId = "satellite" | "streets" | "dark" | "terrain";

export type BaseLayerDef = {
  id: BaseLayerId;
  label: string;
  Icon: typeof Satellite;
  url: string;
  attribution: string;
  maxZoom: number;
};

export const BASE_LAYERS: BaseLayerDef[] = [
  {
    id: "satellite",
    label: "Satélite",
    Icon: Satellite,
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution:
      'Tiles &copy; <a href="https://www.esri.com/" target="_blank" rel="noreferrer">Esri</a> &mdash; Source: Esri, Maxar, Earthstar Geographics',
    maxZoom: 19,
  },
  {
    id: "streets",
    label: "Calles",
    Icon: MapIcon,
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    maxZoom: 19,
  },
  {
    id: "dark",
    label: "Oscuro",
    Icon: Moon,
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    attribution:
      '&copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a> &copy; OpenStreetMap',
    maxZoom: 19,
  },
  {
    id: "terrain",
    label: "Terreno",
    Icon: Mountain,
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://opentopomap.org" target="_blank" rel="noreferrer">OpenTopoMap</a> (CC-BY-SA)',
    maxZoom: 17,
  },
];

type Props = {
  active: BaseLayerId;
  onChange: (id: BaseLayerId) => void;
  className?: string;
};

export function BaseLayerSelector({ active, onChange, className = "" }: Props) {
  return (
    <div
      role="group"
      aria-label="Capa base del mapa"
      className={
        "flex gap-1 rounded-2xl border border-border/40 bg-background/90 p-1.5 shadow-xl backdrop-blur-md supports-[backdrop-filter]:bg-background/75 " +
        className
      }
    >
      {BASE_LAYERS.map(({ id, label, Icon }) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={isActive}
            title={label}
            data-testid={`base-layer-${id}`}
            data-active={isActive}
            className={
              "flex w-14 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[10px] font-medium transition-colors " +
              (isActive
                ? "bg-primary/15 text-primary ring-2 ring-primary"
                : "text-muted-foreground hover:bg-muted/70")
            }
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        );
      })}
    </div>
  );
}
