"use client";

/**
 * MonthlySparkline — Sprint H4.
 *
 * Sparkline SVG inline (~120x36 px, 0 deps) que muestra la distribución
 * estimada de generación mensual a partir del annual_kwh y la latitud.
 *
 * Honestidad técnica: el backend hoy solo retorna `annual_kwh` (suma).
 * La distribución mensual usa un perfil PVGIS típico para México por
 * hemisferio norte (pico verano, dip invierno). Etiquetada como
 * "Distribución estimada" para que el usuario no confunda con datos
 * específicos de su techo.
 *
 * Cuando el backend retorne `pv.monthly_kwh` (TODO H+1), reemplazar
 * la generación sintética por los valores reales — la API del
 * componente se mantiene.
 */
import { useMemo } from "react";

// Perfil mensual PVGIS típico para México central (lat ~19-25°N).
// Suma = 1.0. Pico: marzo-mayo (irradiancia alta, días claros pre-lluvias).
// Dip: diciembre-enero (días cortos, frentes fríos).
const MX_MONTHLY_PROFILE: readonly number[] = [
  0.080, 0.083, 0.094, 0.092, 0.092, 0.082,
  0.083, 0.083, 0.077, 0.081, 0.077, 0.076,
];

const MONTH_LABELS = ["E", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

export function deriveMonthlyKwh(annualKwh: number): number[] {
  return MX_MONTHLY_PROFILE.map((f) => Math.round(annualKwh * f));
}

type Props = {
  annualKwh: number;
  width?: number;
  height?: number;
  className?: string;
  /** Mostrar etiquetas de mes debajo. Default false. */
  showLabels?: boolean;
};

export function MonthlySparkline({
  annualKwh,
  width = 240,
  height = 56,
  className,
  showLabels = true,
}: Props) {
  const monthly = useMemo(() => deriveMonthlyKwh(annualKwh), [annualKwh]);
  const max = Math.max(...monthly);
  const min = Math.min(...monthly);
  const range = max - min || 1;

  // Padding interior para que los puntos no toquen el borde.
  const padX = 8;
  const padTop = 4;
  const padBottom = showLabels ? 14 : 4;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;

  // Coordenadas X uniformes (12 puntos).
  const pts = monthly.map((v, i) => {
    const x = padX + (innerW * i) / (monthly.length - 1);
    const y = padTop + innerH - ((v - min) / range) * innerH;
    return { x, y, v };
  });

  // Path SVG: M x0,y0 L x1,y1 L ...
  const linePath = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");

  // Path para área debajo de la curva (relleno suave).
  const areaPath =
    linePath +
    ` L${pts[pts.length - 1].x.toFixed(1)},${(padTop + innerH).toFixed(1)}` +
    ` L${pts[0].x.toFixed(1)},${(padTop + innerH).toFixed(1)} Z`;

  const peakIdx = monthly.indexOf(max);
  const peak = pts[peakIdx];

  return (
    <div className={className}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height={height}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Distribución mensual estimada, máximo en ${MONTH_LABELS[peakIdx]} (${max} kWh)`}
      >
        <defs>
          <linearGradient id="sparkfill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgb(16 185 129)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="rgb(16 185 129)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#sparkfill)" />
        <path
          d={linePath}
          fill="none"
          className="stroke-emerald-600"
          strokeWidth="1.75"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle cx={peak.x} cy={peak.y} r="3" className="fill-emerald-600" />
        {showLabels &&
          MONTH_LABELS.map((m, i) => (
            <text
              key={m + i}
              x={pts[i].x}
              y={height - 2}
              textAnchor="middle"
              className="fill-muted-foreground text-[8px]"
            >
              {m}
            </text>
          ))}
      </svg>
    </div>
  );
}
