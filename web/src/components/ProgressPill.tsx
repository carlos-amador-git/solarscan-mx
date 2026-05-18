"use client";

/**
 * ProgressPill — Sprint I2.
 *
 * Indicador de progreso flotante minimalista que reemplaza la idea
 * agrorentable-style del stepper masivo (Gemini cross-audit veredicto:
 * "un stepper de bolitas grita formulario corporativo web 2.0 y choca
 * con Map-First").
 *
 * Diseño:
 *   - Píldora flotante: 3 dots (●○○ → ●●○ → ●●●) + label "{n}/3 · {título}".
 *   - Lee `currentStep` del MapShellContext (escrito por EstimatorForm
 *     via useEffect sobre locationTouched/systemTouched).
 *   - Glass backplate (backdrop-blur + opacity) para legibilidad sobre
 *     cualquier color de mapa.
 *   - Sobre el form panel izquierdo en desktop; arriba bajo el SiteNav
 *     en mobile.
 *   - Cuando step==3 (todos completos) cambia a amber-500 con check.
 *
 * a11y: aria-live=polite anuncia cambio de paso; el label es leído por
 * screen readers cada vez que el step avanza.
 */
import { useTranslations } from "next-intl";

import { useOptionalMapShell } from "./MapShellContext";

export function ProgressPill() {
  const t = useTranslations("estimator.steps");
  const mapShell = useOptionalMapShell();
  if (!mapShell) return null;

  const step = mapShell.currentStep;
  const total = 3;
  const labels = {
    1: t("location"),
    2: t("system"),
    3: t("consumption"),
  } as const;
  const label = labels[step];
  const isComplete = step === 3;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={
        "pointer-events-auto inline-flex items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-xs shadow-md backdrop-blur-md transition-colors " +
        (isComplete
          ? "border-amber-300 bg-amber-50/90 text-amber-900"
          : "border-border/40 bg-background/85 text-foreground")
      }
    >
      <span className="flex items-center gap-1" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <span
            key={i}
            className={
              "size-1.5 rounded-full transition-colors " +
              (i <= step
                ? isComplete
                  ? "bg-amber-600"
                  : "bg-foreground"
                : "bg-foreground/25")
            }
          />
        ))}
      </span>
      <span className="font-[family-name:var(--font-mono)] tabular-nums uppercase tracking-widest text-muted-foreground">
        {step}/{total}
      </span>
      <span className="max-w-[180px] truncate font-medium">{label}</span>
    </div>
  );
}
