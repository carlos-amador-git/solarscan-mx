"use client";

/**
 * CompararPage — Sprint K2.
 *
 * Tabla lado a lado de 2-3 SavedCalculation. La columna izquierda lista las
 * métricas (rows del t.rows.*), las columnas a la derecha son cada cálculo.
 * Resalta la "mejor" celda en cada métrica que tenga un winner claro:
 *   - Generación, rendimiento, factor de capacidad, NPV, IRR -> mayor mejor
 *   - Inversión, payback -> menor mejor
 *
 * Si no hay payback (sin tarifa/consumo) se omite la fila del winner para
 * esa columna y se muestra "—". Si hay tie (diferencia <0.5%) no se resalta
 * para no engañar al usuario.
 */
import { AlertCircle, ArrowLeft, Trophy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { SiteNav } from "@/components/SiteNav";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCalculation, type SavedCalculation } from "@/lib/persistence";

type Direction = "higher" | "lower";

type Row = {
  key: string;
  label: string;
  values: (string | null)[];
  raw: (number | null)[];
  direction?: Direction;
  /**
   * L2.5-D P1.1 — Si la fila representa un rango (low, high) en vez de un
   * punto, lo guardamos aquí para que `winnerIndex` use overlap detection
   * en vez de comparar promedios (que oculta la varianza).
   * Solo aplica a "investment" hoy; extensible a futuras filas con bandas.
   */
  ranges?: Array<{ low: number; high: number } | null>;
};

/**
 * L2.5-D P1.1 — Detección honesta de ganador entre rangos.
 *
 * El audit Gemini detectó que declarar un "winner" en inversión usando el
 * promedio `(low + high) / 2` esconde la varianza: A=[50k-80k] vs B=[60k-70k]
 * tienen promedios 65k vs 65k, pero sus bandas se solapan ~70%. No hay
 * ganador estadístico — declarar uno induce falsa precisión al usuario.
 *
 * Esta función devuelve -1 (tie) cuando el solape entre los dos mejores
 * rangos supera el 20% del span de la unión (Jaccard-like). Esto es
 * conservador: en duda → empate, NUNCA inventar precisión.
 *
 * Threshold 20% elegido por el audit Gemini con base en práctica de
 * intervals en estadística (Welch's t-test ~5%, intervalos visuales >20%).
 */
export function winnerByRangeOverlap(
  ranges: Array<{ low: number; high: number } | null>,
  direction: Direction,
): number {
  const valid = ranges
    .map((r, i) => ({ r, i }))
    .filter((x): x is { r: { low: number; high: number }; i: number } => x.r != null);
  if (valid.length < 2) return -1;

  // El mejor en "lower" tiene el menor low; en "higher" tiene el mayor high.
  const sorted = [...valid].sort((a, b) =>
    direction === "higher" ? b.r.high - a.r.high : a.r.low - b.r.low,
  );
  const best = sorted[0];
  const second = sorted[1];

  const overlap = Math.max(
    0,
    Math.min(best.r.high, second.r.high) -
      Math.max(best.r.low, second.r.low),
  );
  const unionSpan =
    Math.max(best.r.high, second.r.high) - Math.min(best.r.low, second.r.low);

  // NP2.2 fix (Gemini re-audit): unionSpan==0 ocurre cuando ambos rangos
  // son idénticos y colapsados al mismo punto (ej. [0,0] vs [0,0]). En
  // ese caso son indistinguibles — devolvemos tie inequívoco en vez de
  // dejar NaN propagar a una comparación silenciosamente falsa.
  if (unionSpan === 0) return -1;
  if (overlap / unionSpan > 0.2) return -1;
  return best.i;
}

export function CompararPage() {
  const t = useTranslations("comparar");
  const locale = useLocale();
  const numFmt = useMemo(
    () =>
      new Intl.NumberFormat(locale === "en" ? "en-US" : "es-MX", {
        maximumFractionDigits: 0,
      }),
    [locale],
  );

  const searchParams = useSearchParams();
  const ids = useMemo(
    () =>
      (searchParams.get("ids") ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [searchParams],
  );

  const [calcs, setCalcs] = useState<SavedCalculation[]>([]);
  const [mounted, setMounted] = useState(false);
  // P1.4 — guarda los IDs que el usuario pidió pero no resolvieron (borrados
  // por FIFO MAX_SAVED=20, eliminados manualmente, o IDs inválidos).
  const [missingIds, setMissingIds] = useState<string[]>([]);

  useEffect(() => {
    setMounted(true);
    const resolved = ids.map((id) => ({ id, calc: getCalculation(id) }));
    const found = resolved
      .map((r) => r.calc)
      .filter((c): c is SavedCalculation => c != null);
    const missing = resolved.filter((r) => r.calc == null).map((r) => r.id);
    setCalcs(found);
    setMissingIds(missing);
  }, [ids]);

  // Filas comparativas. Cada cell guarda el valor crudo (numérico) y el
  // formato user-facing. El "winner" se calcula sobre raw, no sobre string.
  const rows: Row[] = useMemo(() => {
    if (calcs.length === 0) return [];
    const r: Row[] = [];

    r.push({
      key: "name",
      label: t("rows.name"),
      values: calcs.map((c) => c.name),
      raw: calcs.map(() => null),
    });

    r.push({
      key: "location",
      label: t("rows.location"),
      values: calcs.map(
        (c) => `${c.input.lat.toFixed(2)}, ${c.input.lon.toFixed(2)}`,
      ),
      raw: calcs.map(() => null),
    });

    r.push({
      key: "capacity",
      label: t("rows.capacity"),
      values: calcs.map((c) =>
        t("kwp", { value: c.input.capacity_kw.toFixed(1) }),
      ),
      raw: calcs.map((c) => c.input.capacity_kw),
    });

    r.push({
      key: "tilt",
      label: t("rows.tilt"),
      values: calcs.map((c) => t("deg", { value: c.input.tilt_deg.toFixed(0) })),
      raw: calcs.map(() => null),
    });

    r.push({
      key: "azimuth",
      label: t("rows.azimuth"),
      values: calcs.map((c) =>
        t("deg", { value: c.input.azimuth_deg.toFixed(0) }),
      ),
      raw: calcs.map(() => null),
    });

    r.push({
      key: "tariff",
      label: t("rows.tariff"),
      values: calcs.map((c) =>
        c.input.tariff_category
          ? t("tariffCode", { code: c.input.tariff_category })
          : t("noData"),
      ),
      raw: calcs.map(() => null),
    });

    r.push({
      key: "annualConsumption",
      label: t("rows.annualConsumption"),
      values: calcs.map((c) =>
        c.input.annual_consumption_kwh != null
          ? t("kwhYear", {
              value: numFmt.format(c.input.annual_consumption_kwh),
            })
          : t("noData"),
      ),
      raw: calcs.map(() => null),
    });

    r.push({
      key: "annualGeneration",
      label: t("rows.annualGeneration"),
      values: calcs.map((c) =>
        c.output?.pv.annual_kwh != null
          ? t("kwhYear", { value: numFmt.format(c.output.pv.annual_kwh) })
          : t("noData"),
      ),
      raw: calcs.map((c) => c.output?.pv.annual_kwh ?? null),
      direction: "higher",
    });

    r.push({
      key: "specificYield",
      label: t("rows.specificYield"),
      values: calcs.map((c) =>
        c.output?.pv.specific_yield_kwh_per_kw != null
          ? t("kwhKwp", {
              value: numFmt.format(c.output.pv.specific_yield_kwh_per_kw),
            })
          : t("noData"),
      ),
      raw: calcs.map((c) => c.output?.pv.specific_yield_kwh_per_kw ?? null),
      direction: "higher",
    });

    r.push({
      key: "capacityFactor",
      label: t("rows.capacityFactor"),
      values: calcs.map((c) =>
        c.output?.pv.capacity_factor != null
          ? t("percent", {
              value: (c.output.pv.capacity_factor * 100).toFixed(1),
            })
          : t("noData"),
      ),
      raw: calcs.map((c) => c.output?.pv.capacity_factor ?? null),
      direction: "higher",
    });

    r.push({
      key: "panels",
      label: t("rows.panels"),
      values: calcs.map((c) =>
        c.output?.system.panels_recommended != null
          ? String(c.output.system.panels_recommended)
          : t("noData"),
      ),
      raw: calcs.map(() => null),
    });

    r.push({
      key: "investment",
      label: t("rows.investment"),
      values: calcs.map((c) => {
        if (!c.output) return t("noData");
        const low = c.output.investment.low_mxn / 1000;
        const high = c.output.investment.high_mxn / 1000;
        return `${t("mxnK", { value: low.toFixed(0) })}–${t("mxnK", { value: high.toFixed(0) })}`;
      }),
      raw: calcs.map((c) =>
        c.output != null
          ? (c.output.investment.low_mxn + c.output.investment.high_mxn) / 2
          : null,
      ),
      // L2.5-D P1.1: usamos `ranges` para que winnerIndex detecte solape
      // y devuelva tie en vez de declarar ganador con promedios engañosos.
      ranges: calcs.map((c) =>
        c.output != null
          ? {
              low: c.output.investment.low_mxn,
              high: c.output.investment.high_mxn,
            }
          : null,
      ),
      direction: "lower",
    });

    r.push({
      key: "paybackLow",
      label: t("rows.paybackLow"),
      values: calcs.map((c) =>
        c.output?.payback?.payback_years_low != null
          ? t("years", {
              value: c.output.payback.payback_years_low.toFixed(1),
            })
          : t("noData"),
      ),
      raw: calcs.map((c) => c.output?.payback?.payback_years_low ?? null),
      direction: "lower",
    });

    r.push({
      key: "paybackHigh",
      label: t("rows.paybackHigh"),
      values: calcs.map((c) =>
        c.output?.payback?.payback_years_high != null
          ? t("years", {
              value: c.output.payback.payback_years_high.toFixed(1),
            })
          : t("noData"),
      ),
      raw: calcs.map((c) => c.output?.payback?.payback_years_high ?? null),
      direction: "lower",
    });

    r.push({
      key: "npv",
      label: t("rows.npv"),
      values: calcs.map((c) =>
        c.output?.financial?.npv_mxn != null
          ? t("mxnK", {
              value: (c.output.financial.npv_mxn / 1000).toFixed(0),
            })
          : t("noData"),
      ),
      raw: calcs.map((c) => c.output?.financial?.npv_mxn ?? null),
      direction: "higher",
    });

    r.push({
      key: "irr",
      label: t("rows.irr"),
      values: calcs.map((c) =>
        c.output?.financial?.irr_percent != null
          ? t("percent", {
              value: c.output.financial.irr_percent.toFixed(1),
            })
          : t("noData"),
      ),
      raw: calcs.map((c) => c.output?.financial?.irr_percent ?? null),
      direction: "higher",
    });

    return r;
  }, [calcs, numFmt, t]);

  // Devuelve el índice ganador (o -1 si no aplica / es tie <0.5% / rangos solapados).
  function winnerIndex(row: Row): number {
    if (!row.direction) return -1;
    // L2.5-D P1.1: si la fila tiene `ranges` (Inversión), comparamos por
    // solape de bandas en vez de promedios — evita "winner" engañoso cuando
    // los intervalos de incertidumbre se cruzan.
    if (row.ranges) {
      return winnerByRangeOverlap(row.ranges, row.direction);
    }
    const valid = row.raw
      .map((v, i) => ({ v, i }))
      .filter((x): x is { v: number; i: number } => x.v != null);
    if (valid.length < 2) return -1;
    const sorted = [...valid].sort((a, b) =>
      row.direction === "higher" ? b.v - a.v : a.v - b.v,
    );
    const best = sorted[0];
    const second = sorted[1];
    const diff = Math.abs(best.v - second.v);
    const base = Math.abs(second.v) || 1;
    if (diff / base < 0.005) return -1; // tie <0.5%
    return best.i;
  }

  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <SiteNav current="comparar" />

        <header className="mt-6 mb-10">
          <h1 className="text-4xl font-light tracking-tight lg:text-5xl">
            {t("pageTitle")}
          </h1>
          <p className="mt-4 max-w-2xl text-base text-muted-foreground">
            {t("pageDescription")}
          </p>
          <div className="mt-5">
            <Button
              size="sm"
              variant="ghost"
              render={<Link href="/mis-calculos" prefetch={false} />}
            >
              <ArrowLeft className="size-3.5" aria-hidden />
              {t("back")}
            </Button>
          </div>
        </header>

        {/* P1.4 — banner cuando algunos IDs solicitados no se encontraron.
            Aparece independiente del empty state: si el usuario pidió 3 IDs
            y solo 1 existe, mostramos el banner + el resto del flujo. */}
        {mounted && missingIds.length > 0 ? (
          <div
            role="status"
            aria-live="polite"
            className="mb-6 flex items-start gap-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
            <div className="flex-1">
              <p className="font-medium">{t("missingIds.title")}</p>
              <p className="mt-0.5 text-amber-900/85">
                {t("missingIds.body", { count: missingIds.length })}
              </p>
            </div>
            <Button
              size="sm"
              variant="ghost"
              className="shrink-0"
              render={<Link href="/mis-calculos" prefetch={false} />}
            >
              {t("missingIds.cta")}
            </Button>
          </div>
        ) : null}

        {mounted && calcs.length < 2 ? (
          <Card className="border-dashed bg-muted/30">
            <CardHeader>
              <CardTitle className="text-base font-medium">
                {t("empty")}
              </CardTitle>
              <CardDescription>
                <Button
                  size="sm"
                  className="mt-3"
                  render={<Link href="/mis-calculos" prefetch={false} />}
                >
                  {t("back")}
                </Button>
              </CardDescription>
            </CardHeader>
          </Card>
        ) : null}

        {mounted && calcs.length >= 2 ? (
          <div className="overflow-x-auto rounded-md border bg-card shadow-sm">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-left font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-widest text-muted-foreground">
                  <th scope="col" className="px-4 py-3 font-medium">
                    {""}
                  </th>
                  {calcs.map((c) => (
                    <th
                      key={c.id}
                      scope="col"
                      className="px-4 py-3 font-medium text-foreground"
                    >
                      {c.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const winner = winnerIndex(row);
                  return (
                    <tr key={row.key} className="border-b last:border-b-0">
                      <th
                        scope="row"
                        className="bg-muted/20 px-4 py-3 text-left font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-widest text-muted-foreground"
                      >
                        {row.label}
                      </th>
                      {row.values.map((v, i) => {
                        const isWinner = i === winner;
                        return (
                          <td
                            key={i}
                            className={
                              "px-4 py-3 font-[family-name:var(--font-mono)] tabular-nums " +
                              (isWinner
                                ? "bg-emerald-50 font-semibold text-emerald-900"
                                : "")
                            }
                          >
                            <span className="inline-flex items-center gap-1.5">
                              {v ?? t("noData")}
                              {isWinner && (
                                <Trophy
                                  className="size-3.5 text-emerald-700"
                                  aria-label={t("winner")}
                                />
                              )}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}

        <footer className="mt-24 border-t pt-8 font-[family-name:var(--font-mono)] text-xs uppercase tracking-widest text-muted-foreground">
          MD Consultoría TI · Apache 2.0
        </footer>
      </div>
    </main>
  );
}
