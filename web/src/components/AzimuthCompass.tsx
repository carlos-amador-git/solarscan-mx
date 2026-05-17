"use client";

/**
 * AzimuthCompass — Sprint G4.
 *
 * Brújula SVG inline (~50 líneas, cero deps) que traduce el azimut
 * numérico ("180° desde N") en una orientación visual reconocible.
 *
 * Diagnóstico Gemini: "Azimut 180° desde N" es críptico para un dueño
 * de casa. Esto resuelve la fricción dándole un control visual.
 *
 * Comportamiento:
 *   - La aguja apunta al azimut actual (rotación CSS transform).
 *   - Los labels cardinales N/E/S/O son clickables → setValue(0/90/180/270).
 *   - Tamaño compacto (96 px), encaja al lado de los inputs.
 */
import { useMemo } from "react";

type Props = {
  /** Azimut en grados [0, 360), 0=Norte, 90=Este, 180=Sur, 270=Oeste. */
  value: number;
  onChange: (azimuth: number) => void;
  /** Tamaño del SVG en px. Default 96. */
  size?: number;
  className?: string;
};

const CARDINALS = [
  { label: "N", deg: 0 },
  { label: "E", deg: 90 },
  { label: "S", deg: 180 },
  { label: "O", deg: 270 },
];

export function AzimuthCompass({ value, onChange, size = 96, className }: Props) {
  // Normaliza valor a [0, 360) por si llega negativo o >360.
  const angle = useMemo(() => ((value % 360) + 360) % 360, [value]);
  const r = size / 2;

  return (
    <div className={className} aria-label="Brújula de orientación del panel">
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
        {/* Círculo base */}
        <circle
          cx={r}
          cy={r}
          r={r - 4}
          className="fill-muted/40 stroke-border"
          strokeWidth="1"
        />
        {/* Labels cardinales clickables */}
        {CARDINALS.map((c) => {
          const rad = ((c.deg - 90) * Math.PI) / 180;
          const lx = r + (r - 14) * Math.cos(rad);
          const ly = r + (r - 14) * Math.sin(rad);
          const active = Math.round(angle) === c.deg;
          return (
            <text
              key={c.label}
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="central"
              className={
                "cursor-pointer text-[10px] font-medium uppercase tracking-wider " +
                (active ? "fill-emerald-700" : "fill-muted-foreground hover:fill-foreground")
              }
              onClick={() => onChange(c.deg)}
              role="button"
              tabIndex={0}
              aria-label={`Orientar al ${c.label === "N" ? "norte" : c.label === "E" ? "este" : c.label === "S" ? "sur" : "oeste"}`}
            >
              {c.label}
            </text>
          );
        })}
        {/* Aguja: triángulo apuntando al azimut. */}
        <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: `${r}px ${r}px` }}>
          <polygon
            points={`${r},${r - r + 10} ${r - 5},${r} ${r + 5},${r}`}
            className="fill-emerald-600"
          />
          <line
            x1={r}
            y1={r}
            x2={r}
            y2={r - r + 10}
            className="stroke-emerald-600"
            strokeWidth="2"
          />
        </g>
        {/* Centro */}
        <circle cx={r} cy={r} r="3" className="fill-foreground" />
      </svg>
    </div>
  );
}
