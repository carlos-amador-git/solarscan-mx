"use client";

/**
 * ScenarioSimulator — Sprint J (port adaptado de agrorentable).
 *
 * Sliders interactivos en el tab Financiera para que el usuario explore
 * "¿y si pongo más kWp?" / "¿y si la tarifa CFE sube X% al año?" sin
 * re-llenar el form. Recompute en vivo (debounced 400ms) con AbortController
 * para cancelar requests obsoletos.
 *
 * Filosofía:
 *   - Anclar el "original" como el resultado que llegó del flow normal.
 *   - Cada slider tiene rango anclado a su valor original (±50% capacity,
 *     0-12% CFE inflation).
 *   - Mostrar delta vs original en badge (+12% / -8%).
 *   - Respeta prefers-reduced-motion en el RollingNumber.
 *   - Botón "↺ Restablecer" devuelve a los originales.
 */
import { RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { postEstimate, type EstimateResponse } from "@/lib/api";

import { RollingNumber } from "./RollingNumber";

type Props = {
  /** Resultado original al cargar el tab. */
  original: EstimateResponse;
  /** Inputs originales para reconstruir el request con overrides. */
  originalInput: {
    lat: number;
    lon: number;
    capacity_kw: number;
    tilt_deg: number;
    azimuth_deg: number;
    tariff_category?: string;
    annual_consumption_kwh?: number;
  };
};

const DEBOUNCE_MS = 400;

export function ScenarioSimulator({ original, originalInput }: Props) {
  // Rangos anclados al original.
  const capMin = useMemo(
    () => Math.max(0.5, originalInput.capacity_kw * 0.5),
    [originalInput.capacity_kw],
  );
  const capMax = useMemo(
    () => Math.min(50, originalInput.capacity_kw * 1.5),
    [originalInput.capacity_kw],
  );

  const [simCapacity, setSimCapacity] = useState(originalInput.capacity_kw);
  const [simInflation, setSimInflation] = useState(0.04); // 4% default (CFE histórico)

  const [simResult, setSimResult] = useState<EstimateResponse>(original);
  const [loading, setLoading] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const isModified =
    Math.abs(simCapacity - originalInput.capacity_kw) > 0.01 ||
    Math.abs(simInflation - 0.04) > 0.001;

  const refetch = useCallback(async () => {
    abortRef.current?.abort();
    const ctl = new AbortController();
    abortRef.current = ctl;
    setLoading(true);
    try {
      const next = await postEstimate({
        ...originalInput,
        capacity_kw: Math.round(simCapacity * 10) / 10,
        ...(originalInput.tariff_category
          ? { tariff_category: originalInput.tariff_category }
          : {}),
        ...(originalInput.annual_consumption_kwh != null
          ? { annual_consumption_kwh: originalInput.annual_consumption_kwh }
          : {}),
        financial: {
          electricity_inflation_rate: simInflation,
        },
      } as Parameters<typeof postEstimate>[0]);
      if (!ctl.signal.aborted) {
        setSimResult(next);
      }
    } catch (e) {
      if (e instanceof Error && e.name !== "AbortError") {
        // silent — el usuario sigue viendo el último resultado válido
      }
    } finally {
      if (!ctl.signal.aborted) setLoading(false);
    }
  }, [originalInput, simCapacity, simInflation]);

  // Debounced refetch cuando cambian los sliders.
  useEffect(() => {
    if (!isModified) {
      setSimResult(original);
      return;
    }
    const handle = setTimeout(refetch, DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [isModified, refetch, original]);

  const reset = () => {
    abortRef.current?.abort();
    setSimCapacity(originalInput.capacity_kw);
    setSimInflation(0.04);
    setSimResult(original);
  };

  // Deltas % vs original.
  const annualKwh = simResult.pv.annual_kwh;
  const annualDelta =
    original.pv.annual_kwh > 0
      ? ((annualKwh - original.pv.annual_kwh) / original.pv.annual_kwh) * 100
      : 0;

  const paybackHigh = simResult.payback?.payback_years_high ?? null;
  const origPaybackHigh = original.payback?.payback_years_high ?? null;
  const paybackDelta =
    paybackHigh != null && origPaybackHigh != null && origPaybackHigh > 0
      ? ((paybackHigh - origPaybackHigh) / origPaybackHigh) * 100
      : null;

  // Gauge color por payback rating.
  const paybackGauge =
    paybackHigh != null
      ? paybackHigh < 5
        ? { label: "Excelente", color: "text-emerald-700", bg: "bg-emerald-100" }
        : paybackHigh < 10
          ? { label: "Razonable", color: "text-amber-700", bg: "bg-amber-100" }
          : { label: "Lento", color: "text-destructive", bg: "bg-destructive/10" }
      : null;

  return (
    <section
      aria-labelledby="scenario-sim-heading"
      className="space-y-4 rounded-lg border bg-background/40 p-4 backdrop-blur"
    >
      <div className="flex items-center justify-between">
        <h4
          id="scenario-sim-heading"
          className="font-[family-name:var(--font-mono)] text-[11px] font-semibold uppercase tracking-widest text-foreground"
        >
          ¿Y si simulamos otro escenario?
        </h4>
        {isModified && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={reset}
            aria-label="Restablecer escenario original"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            Restablecer
          </Button>
        )}
      </div>

      <div className="space-y-3">
        <div className="space-y-1">
          <div className="flex items-baseline justify-between">
            <label className="text-xs text-muted-foreground">
              Capacidad simulada
            </label>
            <span className="font-[family-name:var(--font-mono)] text-sm tabular-nums">
              {simCapacity.toFixed(1)} kWp
            </span>
          </div>
          <Slider
            ariaLabel="Capacidad instalada simulada"
            value={simCapacity}
            min={capMin}
            max={capMax}
            step={0.5}
            onChange={setSimCapacity}
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-baseline justify-between">
            <label className="text-xs text-muted-foreground">
              Inflación CFE anual
            </label>
            <span className="font-[family-name:var(--font-mono)] text-sm tabular-nums">
              {(simInflation * 100).toFixed(1)}%
            </span>
          </div>
          <Slider
            ariaLabel="Inflación CFE anual simulada"
            value={simInflation}
            min={0}
            max={0.12}
            step={0.005}
            onChange={setSimInflation}
          />
        </div>
      </div>

      <div
        className="grid grid-cols-2 gap-3 border-t pt-3"
        aria-live="polite"
        aria-busy={loading}
      >
        <div>
          <div className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-widest text-muted-foreground">
            Generación anual
          </div>
          <div className="font-[family-name:var(--font-mono)] text-2xl font-bold tabular-nums text-amber-600">
            <RollingNumber value={annualKwh} />
          </div>
          <div className="text-[10px] text-muted-foreground">kWh / año</div>
          {Math.abs(annualDelta) > 0.5 && (
            <div
              className={
                "mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] tabular-nums " +
                (annualDelta > 0
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-destructive/10 text-destructive")
              }
            >
              {annualDelta > 0 ? "+" : ""}
              {annualDelta.toFixed(1)}% vs original
            </div>
          )}
        </div>

        <div>
          <div className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-widest text-muted-foreground">
            Payback (alto)
          </div>
          <div className="font-[family-name:var(--font-mono)] text-2xl font-bold tabular-nums">
            {paybackHigh != null ? (
              <>
                <RollingNumber
                  value={paybackHigh}
                  format={(v) => v.toFixed(1)}
                />
                <span className="ml-1 text-sm font-normal text-muted-foreground">
                  años
                </span>
              </>
            ) : (
              <span className="text-base text-muted-foreground">—</span>
            )}
          </div>
          {paybackGauge && (
            <div
              className={
                "mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] " +
                paybackGauge.bg +
                " " +
                paybackGauge.color
              }
            >
              {paybackGauge.label}
            </div>
          )}
          {paybackDelta != null && Math.abs(paybackDelta) > 0.5 && (
            <div
              className={
                "ml-1 mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] tabular-nums " +
                (paybackDelta < 0
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-destructive/10 text-destructive")
              }
            >
              {paybackDelta > 0 ? "+" : ""}
              {paybackDelta.toFixed(1)}% vs original
            </div>
          )}
        </div>
      </div>

      {loading && (
        <p className="text-[10px] italic text-muted-foreground">
          Recalculando…
        </p>
      )}
    </section>
  );
}
