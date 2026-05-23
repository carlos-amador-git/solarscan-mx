"use client";

/**
 * EvaluationPage — single-page con expandables.
 *
 * Layout 2-columnas (Patrón F técnico):
 *   - Sticky header con kpis (kWh/año, % vs PVGIS, P90) siempre visibles.
 *   - Columna izq: inputs en 5 grupos <details>.
 *   - Columna der: waterfall + comparativa + uncertainty + downloads.
 *   - Methodology section abajo (full-width).
 *
 * Sprint E3/E4. Debounce 500 ms al cambiar inputs para no saturar backend.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  type CellTempModel,
  type ExpertEstimateRequest,
  type ExpertEstimateResponse,
  type IamModel,
  type ShadingMode,
  type SpectralModel,
  type TranspositionModel,
  postExpertEstimate,
} from "@/lib/expertApi";
import { InputColumn, type ExpertInputsState } from "./InputColumn";
import { OutputColumn } from "./OutputColumn";
import { MethodologySection } from "./MethodologySection";
import { SiteFooter } from "@/components/SiteFooter";

const DEFAULT_INPUTS: ExpertInputsState = {
  lat: "19.62",
  lon: "-99.32",
  capacity_kw: "5.0",
  tilt_deg: "20",
  azimuth_deg: "180",
  // Losses
  soiling_percent: "2.0",
  shading_uniform_percent: "3.0",
  mismatch_percent: "2.0",
  wiring_dc_percent: "2.0",
  connections_percent: "0.5",
  lid_percent: "1.5",
  nameplate_percent: "1.0",
  availability_percent: "3.0",
  // Architecture
  dc_ac_ratio: "1.2",
  inverter_efficiency_percent: "96",
  albedo: "0.2",
  degradation_percent_per_year: "0.5",
  gamma_pdc: "-0.004",
  // Models
  transposition_model: "haydavies",
  iam_model: "physical",
  spectral_model: "none",
  cell_temp_model: "sapm_close",
  shading_mode: "flat",
  // Uncertainty
  sigma_resource_percent: "4",
  sigma_transposition_percent: "3",
  sigma_soiling_percent: "2",
  sigma_degradation_percent: "1",
};

function buildRequest(s: ExpertInputsState): ExpertEstimateRequest {
  const num = (v: string) => (v === "" ? undefined : Number(v));
  return {
    lat: Number(s.lat),
    lon: Number(s.lon),
    capacity_kw: Number(s.capacity_kw),
    tilt_deg: num(s.tilt_deg),
    azimuth_deg: num(s.azimuth_deg),
    include_hourly: false,
    assumptions: {
      soiling_percent: num(s.soiling_percent),
      shading_uniform_percent: num(s.shading_uniform_percent),
      mismatch_percent: num(s.mismatch_percent),
      wiring_dc_percent: num(s.wiring_dc_percent),
      connections_percent: num(s.connections_percent),
      lid_percent: num(s.lid_percent),
      nameplate_percent: num(s.nameplate_percent),
      availability_percent: num(s.availability_percent),
      dc_ac_ratio: num(s.dc_ac_ratio),
      inverter_efficiency_percent: num(s.inverter_efficiency_percent),
      albedo: num(s.albedo),
      degradation_percent_per_year: num(s.degradation_percent_per_year),
      gamma_pdc: num(s.gamma_pdc),
      transposition_model: (s.transposition_model || undefined) as
        | TranspositionModel
        | undefined,
      iam_model: (s.iam_model || undefined) as IamModel | undefined,
      spectral_model: (s.spectral_model || undefined) as
        | SpectralModel
        | undefined,
      cell_temp_model: (s.cell_temp_model || undefined) as
        | CellTempModel
        | undefined,
      shading_mode: (s.shading_mode || undefined) as ShadingMode | undefined,
      sigma_resource_percent: num(s.sigma_resource_percent),
      sigma_transposition_percent: num(s.sigma_transposition_percent),
      sigma_soiling_percent: num(s.sigma_soiling_percent),
      sigma_degradation_percent: num(s.sigma_degradation_percent),
    },
  };
}

export function EvaluationPage() {
  const t = useTranslations("evaluacion");
  const [inputs, setInputs] = useState<ExpertInputsState>(DEFAULT_INPUTS);
  const [response, setResponse] = useState<ExpertEstimateResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const recalculate = useCallback(async (s: ExpertInputsState) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const req = buildRequest(s);
      const resp = await postExpertEstimate(req, controller.signal);
      setResponse(resp);
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Debounce 500 ms para live update
  useEffect(() => {
    const handle = setTimeout(() => {
      void recalculate(inputs);
    }, 500);
    return () => clearTimeout(handle);
  }, [inputs, recalculate]);

  const stickyKpis = useMemo(() => {
    if (!response) {
      return { annual: "—", delta: "—", p90: "—" };
    }
    return {
      annual: `${Math.round(response.pv.annual_kwh).toLocaleString()} ${t(
        "stickyHeader.annualKwh",
      )}`,
      delta: `${response.comparison_pvgis_server.delta_percent_vs_local >= 0 ? "+" : ""}${response.comparison_pvgis_server.delta_percent_vs_local.toFixed(1)}% ${t("stickyHeader.deltaVsPvgis")}`,
      p90: `${Math.round(response.uncertainty.p90_kwh).toLocaleString()} ${t("stickyHeader.p90")}`,
    };
  }, [response, t]);

  return (
    <main className="min-h-dvh bg-background">
      {/* Sticky header — siempre visible para que el experto vea el impacto al editar */}
      <header
        className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80"
        aria-label={t("stickyHeader.annualKwh")}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
          <h1 className="text-sm font-medium uppercase tracking-widest">
            {t("pageTitle")}
          </h1>
          <div className="flex items-center gap-4 font-[family-name:var(--font-mono)] text-xs">
            <div data-testid="kpi-annual" className="tabular-nums">
              {stickyKpis.annual}
            </div>
            <div data-testid="kpi-delta" className="tabular-nums text-amber-700">
              {stickyKpis.delta}
            </div>
            <div data-testid="kpi-p90" className="tabular-nums text-muted-foreground">
              {stickyKpis.p90}
            </div>
            {loading && (
              <span className="text-muted-foreground" data-testid="loading-pill">
                {t("stickyHeader.recalculating")}
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-8 lg:py-12">
        <p className="mb-8 max-w-3xl text-sm text-muted-foreground">
          {t("pageDescription")}
        </p>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
          <div className="space-y-4">
            <InputColumn inputs={inputs} onChange={setInputs} />
          </div>
          <div className="space-y-6">
            {error && (
              <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                {t("outputs.error", { message: error })}
              </div>
            )}
            <OutputColumn response={response} loading={loading} />
          </div>
        </div>

        <MethodologySection citations={response?.sources_citations ?? []} />
        <SiteFooter />
      </div>
    </main>
  );
}
