"use client";

/**
 * RollingNumber — Sprint H4.
 *
 * Anima un número de 0 al valor objetivo usando requestAnimationFrame +
 * ease-out cubic. Útil para números grandes en el result panel
 * (annual_kwh, savings_mxn) donde el "rolling effect" da sensación de
 * cálculo en progreso → resultado finalizado.
 *
 * No vuelve a animar si el valor no cambia entre renders. Si cambia
 * (porque el usuario re-estima), recomienza desde 0 → nuevo valor.
 *
 * Respeta prefers-reduced-motion: el usuario que pidió menos animación
 * ve el número directamente sin transición.
 */
import { useEffect, useRef, useState } from "react";

type Props = {
  value: number;
  /** Duración en ms. Default 700ms (siente snappy sin marear). */
  durationMs?: number;
  /** Formateador. Default toLocaleString("es-MX"). */
  format?: (v: number) => string;
  className?: string;
};

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function RollingNumber({
  value,
  durationMs = 700,
  format,
  className,
}: Props) {
  const [display, setDisplay] = useState(0);
  const rafRef = useRef<number | null>(null);
  const prevValueRef = useRef<number | null>(null);

  useEffect(() => {
    // Mismo valor: no re-animar.
    if (prevValueRef.current === value) return;
    prevValueRef.current = value;

    // Respetar prefers-reduced-motion.
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setDisplay(value);
      return;
    }

    const start = performance.now();
    const from = 0;
    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      const v = from + (value - from) * easeOutCubic(t);
      setDisplay(v);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, [value, durationMs]);

  const formatted = format
    ? format(Math.round(display))
    : Math.round(display).toLocaleString("es-MX");

  return <span className={className}>{formatted}</span>;
}
