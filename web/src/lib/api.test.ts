import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getAvisoPrivacidad,
  postCfeManual,
  postEstimate,
  postLead,
  type LeadSubmission,
} from "./api";

const FETCH = global.fetch;

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  global.fetch = FETCH;
});

function mockJsonResponse(body: unknown, init: ResponseInit = { status: 200 }) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
  });
}

describe("postEstimate", () => {
  it("envía POST con JSON body y parsea respuesta", async () => {
    const fakeResponse = {
      location: { lat: 19.62, lon: -99.32 },
      pv: {
        annual_kwh: 8000,
        specific_yield_kwh_per_kw: 1600,
        capacity_factor: 0.18,
      },
      system: { panels_recommended: 10, panel_watts_assumed: 550, source: "x" },
      investment: {
        low_mxn: 85000, mid_mxn: 112500, high_mxn: 140000,
        range_per_kwp_mxn_low: 17000, range_per_kwp_mxn_high: 28000,
        source: "x",
      },
      payback: null,
      financial: null,
      economics: { annual_savings_mxn: null, tariff_category: null, note: null },
    };
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockJsonResponse(fakeResponse),
    );

    const result = await postEstimate({
      lat: 19.62, lon: -99.32, capacity_kw: 5, tilt_deg: 20, azimuth_deg: 180,
    });

    expect(result.pv.annual_kwh).toBe(8000);
    const fetchMock = global.fetch as ReturnType<typeof vi.fn>;
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toContain("/estimate");
    expect(opts?.method).toBe("POST");
    expect(opts?.headers).toMatchObject({ "Content-Type": "application/json" });
  });

  it("lanza Error con HTTP status si !res.ok", async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      new Response("oh no", { status: 502 }),
    );
    await expect(
      postEstimate({
        lat: 19.62, lon: -99.32, capacity_kw: 5, tilt_deg: 20, azimuth_deg: 180,
      }),
    ).rejects.toThrow(/HTTP 502/);
  });
});

describe("postLead", () => {
  const validSubmission: LeadSubmission = {
    email: "demo@example.com",
    consent_accepted: true,
    privacy_notice_version: "2026-05-08",
  };

  it("envía POST con consent flag y parsea ack", async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockJsonResponse({
        lead_id: "abc-123",
        received_at: "2026-05-16T00:00:00Z",
        storage: "memory_only",
        next_steps: "Tu información NO fue almacenada.",
      }),
    );

    const ack = await postLead(validSubmission);

    expect(ack.lead_id).toBe("abc-123");
    expect(ack.storage).toBe("memory_only");
    const fetchMock = global.fetch as ReturnType<typeof vi.fn>;
    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string);
    expect(body.consent_accepted).toBe(true);
    expect(body.privacy_notice_version).toBe("2026-05-08");
  });

  it("lanza con detail string si backend devuelve 422", async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockJsonResponse(
        { detail: "Debes proporcionar email o teléfono" },
        { status: 422 },
      ),
    );
    await expect(postLead(validSubmission)).rejects.toThrow(
      /email o teléfono/,
    );
  });

  it("lanza con HTTP status si detail no es string", async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockJsonResponse(
        { detail: [{ msg: "validation array" }] },
        { status: 422 },
      ),
    );
    await expect(postLead(validSubmission)).rejects.toThrow(/HTTP 422/);
  });
});

describe("postCfeManual", () => {
  it("envía POST a /ingest/cfe-manual y parsea extraction", async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockJsonResponse({
        tariff_category: "1",
        tariff_category_confidence: "medium",
        consumption_history: [],
        missing_fields: [],
        notes: null,
      }),
    );

    const result = await postCfeManual({
      tariff_category: "1",
      periods: [{ period_label: "MAR 2026", year: 2026, month_end: 3, kwh: 250 }],
    });

    expect(result.tariff_category).toBe("1");
    const fetchMock = global.fetch as ReturnType<typeof vi.fn>;
    expect(fetchMock.mock.calls[0][0]).toContain("/ingest/cfe-manual");
  });
});

describe("getAvisoPrivacidad", () => {
  it("GET /legal/aviso-privacidad y parsea version+text+email", async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockJsonResponse({
        version: "2026-05-08",
        text: "Aviso de privacidad…",
        contact_email: "marx@mdconsultoria.mx",
      }),
    );
    const aviso = await getAvisoPrivacidad();
    expect(aviso.version).toBe("2026-05-08");
    expect(aviso.contact_email).toContain("@");
  });
});
