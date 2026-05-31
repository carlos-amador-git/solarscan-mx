"use client";

/**
 * OutputColumn — waterfall + comparativa + uncertainty + downloads.
 *
 * Waterfall implementado con SVG nativo (cero kB extra al bundle).
 * Cada barra anota su delta_percent y modelo aplicado.
 */

import { useTranslations } from "next-intl";
import type { ExpertEstimateResponse, LossStep } from "@/lib/expertApi";
import { Button } from "@/components/ui/button";

type Props = {
  response: ExpertEstimateResponse | null;
  loading: boolean;
};

function fmtNum(v: number, digits = 0): string {
  return v.toLocaleString(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function Waterfall({ steps }: { steps: LossStep[] }) {
  if (steps.length === 0) return null;
  const maxValue = Math.max(...steps.map((s) => s.value_kwh));
  const barHeight = 28;
  const gap = 8;
  const width = 540;
  const labelWidth = 200;
  const barAreaWidth = width - labelWidth - 60;
  const height = steps.length * (barHeight + gap);

  return (
    <svg
      width="100%"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Losses waterfall"
      data-testid="losses-waterfall-svg"
      className="overflow-visible"
    >
      {steps.map((s, idx) => {
        const w = maxValue > 0 ? (s.value_kwh / maxValue) * barAreaWidth : 0;
        const y = idx * (barHeight + gap);
        const isFinal = s.step === "ac_final";
        const isPositive = s.delta_percent > 0;
        const color = isFinal
          ? "#059669"
          : isPositive
            ? "#3b82f6"
            : "#94a3b8";
        return (
          <g key={s.step} data-step={s.step}>
            <text
              x={0}
              y={y + barHeight / 2 + 4}
              fontSize={11}
              className="fill-current"
            >
              {s.label}
            </text>
            <rect
              x={labelWidth}
              y={y}
              width={Math.max(w, 1)}
              height={barHeight}
              rx={3}
              fill={color}
              opacity={0.85}
            />
            <text
              x={labelWidth + w + 6}
              y={y + barHeight / 2 + 4}
              fontSize={11}
              fontFamily="var(--font-mono)"
              className="fill-current tabular-nums"
            >
              {fmtNum(s.value_kwh)} kWh
            </text>
            <text
              x={labelWidth - 6}
              y={y + barHeight / 2 + 4}
              fontSize={10}
              textAnchor="end"
              className="fill-amber-700 tabular-nums"
            >
              {idx === 0
                ? ""
                : `${s.delta_percent >= 0 ? "+" : ""}${s.delta_percent.toFixed(1)}%`}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function ComparisonPanel({
  response,
}: {
  response: ExpertEstimateResponse;
}) {
  const t = useTranslations("evaluacion.outputs");
  const c = response.comparison_pvgis_server;
  return (
    <section data-testid="comparison-panel" className="rounded-md border bg-card p-4">
      <h3 className="mb-3 text-sm font-medium uppercase tracking-widest">
        {t("comparisonTitle")}
      </h3>
      <table className="w-full text-xs">
        <thead className="text-left text-muted-foreground">
          <tr className="border-b">
            <th className="py-2 pr-3 font-normal">Fuente</th>
            <th className="py-2 pr-3 font-normal text-right">kWh/año</th>
            <th className="py-2 pr-3 font-normal text-right">Δ vs ours</th>
          </tr>
        </thead>
        <tbody className="font-[family-name:var(--font-mono)]">
          <tr>
            <td className="py-1">solarscan-mx (pvlib)</td>
            <td className="py-1 pr-3 text-right tabular-nums">
              {fmtNum(response.pv.annual_kwh)}
            </td>
            <td className="py-1 pr-3 text-right text-emerald-700">baseline</td>
          </tr>
          <tr>
            <td className="py-1">PVGIS server-side</td>
            <td className="py-1 pr-3 text-right tabular-nums">{fmtNum(c.annual_kwh)}</td>
            <td className="py-1 pr-3 text-right tabular-nums text-amber-700">
              {c.delta_percent_vs_local >= 0 ? "+" : ""}
              {c.delta_percent_vs_local.toFixed(2)}%
            </td>
          </tr>
        </tbody>
      </table>
      <p className="mt-3 text-[10px] text-muted-foreground">{c.note}</p>
    </section>
  );
}

function UncertaintyPanel({
  response,
}: {
  response: ExpertEstimateResponse;
}) {
  const t = useTranslations("evaluacion.outputs");
  const u = response.uncertainty;
  return (
    <section data-testid="uncertainty-panel" className="rounded-md border bg-card p-4">
      <h3 className="mb-3 text-sm font-medium uppercase tracking-widest">
        {t("uncertaintyTitle")}
      </h3>
      <div className="grid grid-cols-3 gap-3 font-[family-name:var(--font-mono)] text-xs">
        <div>
          <div className="text-muted-foreground">P50</div>
          <div className="text-lg tabular-nums">{fmtNum(u.p50_kwh)}</div>
        </div>
        <div>
          <div className="text-muted-foreground">P90</div>
          <div className="text-lg tabular-nums">{fmtNum(u.p90_kwh)}</div>
        </div>
        <div>
          <div className="text-muted-foreground">P95</div>
          <div className="text-lg tabular-nums">{fmtNum(u.p95_kwh)}</div>
        </div>
      </div>
      <div className="mt-3 text-[10px] text-muted-foreground">
        σ_total = {u.sigma_total_percent.toFixed(2)}% · {u.method}
      </div>
    </section>
  );
}

function DownloadButtons({
  response,
}: {
  response: ExpertEstimateResponse;
}) {
  const t = useTranslations("evaluacion.outputs");

  function downloadJSON() {
    const blob = new Blob([JSON.stringify(response, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `expert-estimate-${response.case_signature_sha256.slice(0, 12)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadCSV() {
    if (!response.hourly_data) {
      alert("hourly_data no disponible. Habilita include_hourly en el backend.");
      return;
    }
    const h = response.hourly_data;
    const lines = ["hour,ghi_w_m2,poa_w_m2,ac_kw"];
    for (let i = 0; i < h.ghi_w_m2.length; i += 1) {
      lines.push(
        `${i},${h.ghi_w_m2[i]?.toFixed(2) ?? ""},${h.poa_w_m2[i]?.toFixed(2) ?? ""},${h.ac_kw[i]?.toFixed(4) ?? ""}`,
      );
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `expert-estimate-hourly-${response.case_signature_sha256.slice(0, 12)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section data-testid="download-panel" className="rounded-md border bg-card p-4">
      <h3 className="mb-3 text-sm font-medium uppercase tracking-widest">
        {t("downloadTitle")}
      </h3>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" onClick={downloadJSON}>
          {t("downloadJSON")}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={downloadCSV}>
          {t("downloadCSV")}
        </Button>
      </div>
      <p className="mt-2 text-[10px] text-muted-foreground">
        Case sig: <span className="font-[family-name:var(--font-mono)]">{response.case_signature_sha256.slice(0, 16)}…</span>
      </p>
    </section>
  );
}

function Scorecards({ response }: { response: ExpertEstimateResponse }) {
  const cards = [
    {
      label: "Producción P50",
      value: fmtNum(response.uncertainty.p50_kwh),
      unit: "kWh/año",
      accent: true,
    },
    {
      label: "Rendimiento específico",
      value: fmtNum(response.pv.specific_yield_kwh_per_kw),
      unit: "kWh/kWp",
      accent: false,
    },
    {
      label: "Factor de capacidad",
      value: (response.pv.capacity_factor * 100).toFixed(1),
      unit: "%",
      accent: false,
    },
  ];
  return (
    <div
      data-testid="scorecards"
      className="grid grid-cols-1 gap-3 sm:grid-cols-3"
    >
      {cards.map((c) => (
        <div
          key={c.label}
          className={
            "rounded-xl border p-4 shadow-sm " +
            (c.accent
              ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/40 dark:bg-emerald-500/10"
              : "border-border bg-card")
          }
        >
          <div className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-widest text-muted-foreground">
            {c.label}
          </div>
          <div
            className={
              "mt-1 text-3xl font-bold tracking-tight tabular-nums " +
              (c.accent ? "text-emerald-700 dark:text-emerald-300" : "")
            }
          >
            {c.value}
          </div>
          <div className="text-xs text-muted-foreground">{c.unit}</div>
        </div>
      ))}
    </div>
  );
}

export function OutputColumn({ response, loading }: Props) {
  const t = useTranslations("evaluacion.outputs");
  if (!response) {
    return (
      <div className="rounded-md border border-dashed bg-muted/20 p-8 text-center text-sm text-muted-foreground">
        {loading ? t("loading") : "—"}
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <Scorecards response={response} />
      <section data-testid="waterfall-panel" className="rounded-md border bg-card p-4">
        <h3 className="mb-1 text-sm font-medium uppercase tracking-widest">
          {t("waterfallTitle")}
        </h3>
        <p className="mb-3 text-[11px] text-muted-foreground">{t("waterfallSubtitle")}</p>
        <Waterfall steps={response.losses_waterfall} />
      </section>
      <ComparisonPanel response={response} />
      <UncertaintyPanel response={response} />
      <DownloadButtons response={response} />
    </div>
  );
}
