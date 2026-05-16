/**
 * Cliente del endpoint /v1/expert-estimate.
 *
 * Sprint E3. Tipa la request/response a mano para no depender de un
 * generador OpenAPI (cero kB extra al bundle). Mantenido en sync manual
 * con `src/solarscan_mx/api/schemas.py` ExpertEstimateRequest/Response.
 */

import { API_BASE } from "@/lib/constants";

export type TranspositionModel =
  | "isotropic"
  | "haydavies"
  | "reindl"
  | "king"
  | "perez";

export type IamModel = "ashrae" | "physical" | "sapm" | "martin_ruiz";
export type SpectralModel = "none" | "first_solar_2015";
export type CellTempModel =
  | "sapm_close"
  | "sapm_open"
  | "sapm_insulated"
  | "faiman"
  | "pvsyst";
export type ShadingMode = "flat" | "pvgis_horizon";

export type ExpertAssumptions = {
  soiling_percent?: number;
  shading_uniform_percent?: number;
  mismatch_percent?: number;
  wiring_dc_percent?: number;
  connections_percent?: number;
  lid_percent?: number;
  nameplate_percent?: number;
  availability_percent?: number;
  other_percent?: number;
  dc_ac_ratio?: number;
  inverter_efficiency_percent?: number;
  albedo?: number;
  degradation_percent_per_year?: number;
  gamma_pdc?: number;
  transposition_model?: TranspositionModel;
  iam_model?: IamModel;
  spectral_model?: SpectralModel;
  cell_temp_model?: CellTempModel;
  shading_mode?: ShadingMode;
  sigma_resource_percent?: number;
  sigma_transposition_percent?: number;
  sigma_soiling_percent?: number;
  sigma_degradation_percent?: number;
};

export type ExpertEstimateRequest = {
  lat: number;
  lon: number;
  capacity_kw: number;
  tilt_deg?: number;
  azimuth_deg?: number;
  assumptions?: ExpertAssumptions;
  include_hourly?: boolean;
};

export type LossStep = {
  step: string;
  label: string;
  value_kwh: number;
  delta_percent: number;
  model_applied: string;
  source_citation: string;
};

export type ExpertEstimateResponse = {
  pv: {
    annual_kwh: number;
    specific_yield_kwh_per_kw: number;
    capacity_factor: number;
    pr_traditional: number;
    pr_weather_corrected: number;
  };
  losses_waterfall: LossStep[];
  pr: {
    pr_traditional: number;
    pr_weather_corrected: number;
    y_f: number;
    y_r: number;
    t_cell_avg_c: number;
    ck_correction: number;
  };
  uncertainty: {
    p50_kwh: number;
    p90_kwh: number;
    p95_kwh: number;
    sigma_total_percent: number;
    breakdown: Record<string, number>;
    method: string;
    citation: string;
  };
  comparison_pvgis_server: {
    annual_kwh: number;
    delta_kwh_vs_local: number;
    delta_percent_vs_local: number;
    note: string;
  };
  hourly_data: {
    ghi_w_m2: number[];
    poa_w_m2: number[];
    ac_kw: number[];
  } | null;
  assumptions_used: Record<string, unknown>;
  engine: Record<string, string>;
  sources_citations: string[];
  case_signature_sha256: string;
};

export async function postExpertEstimate(
  req: ExpertEstimateRequest,
  signal?: AbortSignal,
): Promise<ExpertEstimateResponse> {
  const res = await fetch(`${API_BASE}/v1/expert-estimate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
    signal,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`expert-estimate ${res.status}: ${text || res.statusText}`);
  }
  return (await res.json()) as ExpertEstimateResponse;
}
