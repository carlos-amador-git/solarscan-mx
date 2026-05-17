"use client";

/**
 * MapAzimuthOverlay — Sprint H2.
 *
 * Brújula grande flotante sobre el mapa satelital que refleja el azimut
 * actual del panel solar (desde MapShellContext). Cuando el usuario
 * cambia el input/compass en el form, esta flecha gira en tiempo real
 * — feedback inmediato de "así apuntará tu panel".
 *
 * Diferencias con AzimuthCompass (G4):
 *   - Tamaño grande (140px, vs 64px del inline) para que sea legible
 *     sobre la imagen satelital.
 *   - Backplate translúcido con backdrop-blur para asegurar contraste
 *     sobre tiles de cualquier color.
 *   - Cardinal label dinámico (Norte / Noreste / Este / Sureste / Sur /
 *     Suroeste / Oeste / Noroeste) en lugar de botones interactivos.
 *     Los controles viven en el form; aquí solo VEMOS.
 *   - Read-only: el componente no acepta `onChange`. La fuente de verdad
 *     es el form via context.
 */
import { useMemo } from "react";

import { useOptionalMapShell } from "./MapShellContext";

const CARDINALS = [
  { dirs: [-22.5, 22.5], label: "Norte" },
  { dirs: [22.5, 67.5], label: "Noreste" },
  { dirs: [67.5, 112.5], label: "Este" },
  { dirs: [112.5, 157.5], label: "Sureste" },
  { dirs: [157.5, 202.5], label: "Sur" },
  { dirs: [202.5, 247.5], label: "Suroeste" },
  { dirs: [247.5, 292.5], label: "Oeste" },
  { dirs: [292.5, 337.5], label: "Noroeste" },
];

function cardinalLabel(angleDeg: number): string {
  // Normaliza el ángulo y mapea al octante.
  const a = ((angleDeg % 360) + 360) % 360;
  // Tratamos Norte como un wrap especial: [337.5, 360) ∪ [0, 22.5).
  if (a >= 337.5 || a < 22.5) return "Norte";
  for (const c of CARDINALS) {
    if (a >= c.dirs[0] && a < c.dirs[1]) return c.label;
  }
  return "Norte";
}

export function MapAzimuthOverlay({ size = 140 }: { size?: number }) {
  const mapShell = useOptionalMapShell();
  const rawAzimuth = mapShell?.azimuth ?? "180";
  const angle = useMemo(() => {
    const parsed = parseFloat(rawAzimuth);
    if (!Number.isFinite(parsed)) return 180;
    return ((parsed % 360) + 360) % 360;
  }, [rawAzimuth]);
  const label = useMemo(() => cardinalLabel(angle), [angle]);
  const r = size / 2;

  if (!mapShell) return null;

  return (
    <div
      className="pointer-events-none flex flex-col items-center gap-2 rounded-2xl border border-border/40 bg-background/70 px-4 py-3 shadow-xl backdrop-blur-md supports-[backdrop-filter]:bg-background/50"
      aria-live="polite"
    >
      <div
        className="relative"
        style={{ width: size, height: size }}
        aria-label="Orientación del panel solar"
      >
        <svg
          viewBox={`0 0 ${size} ${size}`}
          width={size}
          height={size}
          role="img"
          aria-labelledby="map-azimuth-title"
        >
          <title id="map-azimuth-title">
            Panel mira al {label} ({Math.round(angle)}°)
          </title>
          <circle
            cx={r}
            cy={r}
            r={r - 6}
            className="fill-white/40 stroke-foreground/40"
            strokeWidth="1.5"
            strokeDasharray="2 4"
          />
          <text
            x={r}
            y={14}
            textAnchor="middle"
            className="fill-foreground/70 text-[10px] font-semibold uppercase tracking-widest"
          >
            N
          </text>
          <text
            x={size - 6}
            y={r + 4}
            textAnchor="end"
            className="fill-foreground/40 text-[9px] font-medium uppercase"
          >
            E
          </text>
          <text
            x={r}
            y={size - 4}
            textAnchor="middle"
            className="fill-foreground/40 text-[9px] font-medium uppercase"
          >
            S
          </text>
          <text
            x={6}
            y={r + 4}
            textAnchor="start"
            className="fill-foreground/40 text-[9px] font-medium uppercase"
          >
            O
          </text>
          <g
            style={{
              transform: `rotate(${angle}deg)`,
              transformOrigin: `${r}px ${r}px`,
              transition: "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <polygon
              points={`${r},${18} ${r - 8},${r + 4} ${r + 8},${r + 4}`}
              className="fill-emerald-600"
            />
            <line
              x1={r}
              y1={r + 4}
              x2={r}
              y2={r + 20}
              className="stroke-foreground/40"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>
          <circle cx={r} cy={r} r="4" className="fill-foreground" />
        </svg>
      </div>
      <div className="text-center">
        <div className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-widest text-muted-foreground">
          Mira al
        </div>
        <div className="text-lg font-semibold tabular-nums text-foreground">
          {label}
        </div>
        <div className="font-[family-name:var(--font-mono)] text-xs tabular-nums text-muted-foreground">
          {Math.round(angle)}°
        </div>
      </div>
    </div>
  );
}
