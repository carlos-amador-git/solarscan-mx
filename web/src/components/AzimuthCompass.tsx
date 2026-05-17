"use client";

/**
 * AzimuthCompass — Sprint G4 (G6 a11y fix).
 *
 * Brújula SVG inline (~50 líneas, cero deps) que traduce el azimut
 * numérico ("180° desde N") en una orientación visual reconocible.
 *
 * Diagnóstico Gemini: "Azimut 180° desde N" es críptico para un dueño
 * de casa. Esto resuelve la fricción dándole un control visual.
 *
 * Comportamiento:
 *   - La aguja apunta al azimut actual (rotación SVG transform).
 *   - Botones cardinales N/E/S/O posicionados encima del SVG vía CSS
 *     absolute → setea 0/90/180/270 con keyboard handlers nativos.
 *   - Tamaño compacto (64px default), encaja al lado de los inputs.
 *
 * G6 a11y: cardinales son `<button>` reales (no `<text role="button">`)
 * para que Lighthouse a11y pase 100. Los buttons heredan Enter/Space
 * por defecto y son focusable correctamente.
 */
import { useMemo } from "react";

type Props = {
  /** Azimut en grados [0, 360), 0=Norte, 90=Este, 180=Sur, 270=Oeste. */
  value: number;
  onChange: (azimuth: number) => void;
  /** Tamaño del SVG en px. Default 64. */
  size?: number;
  className?: string;
};

const CARDINALS = [
  { label: "N", deg: 0, name: "norte" },
  { label: "E", deg: 90, name: "este" },
  { label: "S", deg: 180, name: "sur" },
  { label: "O", deg: 270, name: "oeste" },
];

export function AzimuthCompass({ value, onChange, size = 64, className }: Props) {
  const angle = useMemo(() => ((value % 360) + 360) % 360, [value]);
  const r = size / 2;

  return (
    <div
      className={`relative ${className ?? ""}`}
      style={{ width: size, height: size }}
      aria-label="Brújula de orientación del panel"
    >
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        role="img"
        aria-labelledby="azimuth-compass-title"
      >
        <title id="azimuth-compass-title">
          Orientación actual: {Math.round(angle)}°
        </title>
        <circle
          cx={r}
          cy={r}
          r={r - 4}
          className="fill-muted/40 stroke-border"
          strokeWidth="1"
        />
        <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: `${r}px ${r}px` }}>
          <polygon
            points={`${r},${10} ${r - 5},${r} ${r + 5},${r}`}
            className="fill-emerald-600"
          />
          <line
            x1={r}
            y1={r}
            x2={r}
            y2={10}
            className="stroke-emerald-600"
            strokeWidth="2"
          />
        </g>
        <circle cx={r} cy={r} r="3" className="fill-foreground" />
      </svg>
      {CARDINALS.map((c) => {
        const rad = ((c.deg - 90) * Math.PI) / 180;
        const lx = r + (r - 14) * Math.cos(rad);
        const ly = r + (r - 14) * Math.sin(rad);
        const active = Math.round(angle) === c.deg;
        return (
          <button
            key={c.label}
            type="button"
            onClick={() => onChange(c.deg)}
            aria-label={`Orientar al ${c.name}`}
            className={
              "absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded text-[10px] font-medium uppercase tracking-wider transition-colors " +
              (active
                ? "text-emerald-700"
                : "text-muted-foreground hover:text-foreground focus-visible:text-foreground")
            }
            style={{ left: lx, top: ly }}
          >
            {c.label}
          </button>
        );
      })}
    </div>
  );
}
