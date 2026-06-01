export { API_BASE } from "./constants";
import { API_BASE } from "./constants";

export type EstimateRequest = {
  lat: number;
  lon: number;
  capacity_kw: number;
  tilt_deg: number;
  azimuth_deg: number;
  annual_consumption_kwh?: number;
  tariff_category?: string;
  dac_region?: string;
  financial?: FinancialInputs;
};

export type SystemRecommendation = {
  panels_recommended: number;
  panel_watts_assumed: number;
  source: string;
};

export type InvestmentRange = {
  low_mxn: number;
  mid_mxn: number;
  high_mxn: number;
  range_per_kwp_mxn_low: number;
  range_per_kwp_mxn_high: number;
  source: string;
};

export type Payback = {
  payback_years_low: number;
  payback_years_high: number;
  note: string;
};

export type FinancialInputs = {
  discount_rate?: number;
  electricity_inflation_rate?: number;
  system_lifetime_years?: number;
  annual_degradation?: number;
};

export type FinancialResult = {
  npv_mxn: number;
  irr_percent: number | null;
  breakeven_year: number | null;
  cumulative_savings_lifetime_mxn: number;
  discount_rate_used: number;
  electricity_inflation_rate_used: number;
  system_lifetime_years_used: number;
  annual_degradation_used: number;
  source: string;
};

export type EstimateResponse = {
  location: { lat: number; lon: number };
  pv: {
    annual_kwh: number;
    specific_yield_kwh_per_kw: number;
    capacity_factor: number;
    /**
     * L3 (Sprint L) — Distribución mensual real desde PVGIS hourly→monthly.
     * Opcional: si len=12 y todos >0, MonthlySparkline lo usa; si null o
     * length inválido, fallback al perfil sintético etiquetado.
     */
    monthly_kwh?: number[] | null;
  };
  system: SystemRecommendation;
  investment: InvestmentRange;
  payback: Payback | null;
  financial: FinancialResult | null;
  economics: {
    annual_savings_mxn: number | null;
    annual_bill_without_pv_mxn?: number | null;
    annual_bill_with_pv_mxn?: number | null;
    tariff_category: string | null;
    dac_region?: string | null;
    tariff_dataset_source?: string | null;
    note: string | null;
  };
};

export async function postEstimate(
  req: EstimateRequest,
): Promise<EstimateResponse> {
  const res = await fetch(`${API_BASE}/estimate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`HTTP ${res.status}: ${detail}`);
  }
  return res.json();
}

export type ConsumptionPeriod = {
  period_label: string;
  year: number;
  month_end: number;
  kwh: number | null;
  amount_mxn: number | null;
  days_in_period: number | null;
  is_estimated: boolean | null;
  data_source: "xml_cfdi" | "pdf" | "html" | "unknown" | null;
};

export type CFEReceiptExtraction = {
  service_number: string | null;
  address_raw: string | null;
  municipality: string | null;
  state: string | null;
  tariff_category: "1" | "1A" | "1B" | "1C" | "1D" | "1E" | "1F" | "DAC" | null;
  tariff_category_confidence: "high" | "medium" | "low";
  current_period_start: string | null;
  current_period_end: string | null;
  current_period_kwh: number | null;
  current_period_amount_mxn: number | null;
  consumption_history: ConsumptionPeriod[];
  estimated_annual_kwh: number | null;
  estimated_annual_kwh_confidence: "high" | "medium" | "low";
  missing_fields: string[];
  notes: string | null;
};

export type AvisoPrivacidad = {
  version: string;
  text: string;
  contact_email: string;
};

export async function getAvisoPrivacidad(): Promise<AvisoPrivacidad> {
  const res = await fetch(`${API_BASE}/legal/aviso-privacidad`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function postCfeXmls(
  files: File[],
  consent: boolean,
): Promise<CFEReceiptExtraction> {
  const fd = new FormData();
  for (const f of files) {
    fd.append("files", f);
  }
  fd.append("consent", consent ? "true" : "false");
  const res = await fetch(`${API_BASE}/ingest/cfe-xml`, {
    method: "POST",
    body: fd,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(body.detail ?? `HTTP ${res.status}`);
  }
  return res.json();
}

export type ManualPeriodEntry = {
  period_label: string;
  year: number;
  month_end: number;
  kwh: number;
};

export type ManualIngestRequest = {
  tariff_category: "1" | "1A" | "1B" | "1C" | "1D" | "1E" | "1F" | "DAC";
  state?: string | null;
  municipality?: string | null;
  periods: ManualPeriodEntry[];
};

export async function postCfeManual(
  req: ManualIngestRequest,
): Promise<CFEReceiptExtraction> {
  const res = await fetch(`${API_BASE}/ingest/cfe-manual`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(body.detail ?? `HTTP ${res.status}`);
  }
  return res.json();
}

export type LeadSubmission = {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  state?: string | null;
  municipality?: string | null;
  capacity_kw?: number | null;
  annual_kwh?: number | null;
  message?: string | null;
  consent_accepted: boolean;
  privacy_notice_version: string;
};

export type LeadAck = {
  lead_id: string;
  received_at: string;
  storage: "memory_only" | "forwarded";
  next_steps: string;
};

export async function postLead(submission: LeadSubmission): Promise<LeadAck> {
  const res = await fetch(`${API_BASE}/lead`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(submission),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(
      typeof body.detail === "string" ? body.detail : `HTTP ${res.status}`,
    );
  }
  return res.json();
}

// --- Sprint G2 — geo endpoints ---

export type GeoSearchResult = {
  state_key: string;
  state_name: string;
  mun_key: string;
  mun_name: string;
  full_name: string;
  lat: number;
  lon: number;
  /** Localidad (INEGI) cuando el resultado es a nivel localidad. */
  loc_key?: string;
  loc_name?: string;
  centroid_source:
    | "locality"
    | "municipal"
    | "state_fallback"
    | "state"
    | "geolocation";
};

export async function geoSearch(
  q: string,
  limit = 10,
  signal?: AbortSignal,
): Promise<GeoSearchResult[]> {
  if (q.trim().length < 2) return [];
  const url = `${API_BASE}/v1/geo/search?q=${encodeURIComponent(q)}&limit=${limit}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  return body.results as GeoSearchResult[];
}
