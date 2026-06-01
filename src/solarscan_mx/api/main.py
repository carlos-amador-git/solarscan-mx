"""FastAPI app — endpoints del estimador solarscan-mx."""

from __future__ import annotations

import os

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from ..detection.bbox import BoundingBox
from ..detection.detect import DetectionEmptyError, detect_buildings
from ..detection.geo_validation import OutsideMexicoError
from ..economics.billing import (
    annual_savings_with_observed_rate,
    annual_savings_with_pv_mxn,
    get_default_dataset,
)
from ..economics.cfe_tariffs import TariffCategory
from ..economics.financial import FinancialInputs, compute_financials
from ..economics.pricing import estimate_investment, estimate_payback, recommend_system
from ..ingestion.cfdi_parser import CFDIParseError, parse_cfdi_xmls
from ..ingestion.privacy import AVISO_PRIVACIDAD_TEXT, AvisoPrivacidad
from ..ingestion.schemas import CFEReceiptExtraction, ConsumptionPeriod
from ..pv_calculation.losses_breakdown import (
    LossesAssumptions,
    instrumented_simulate,
)
from ..pv_calculation.pr_iec61724 import compute_pr
from ..pv_calculation.pvgis_server import simulate_annual_pvgis_server
from ..pv_calculation.pvgis_tmy import get_tmy
from ..pv_calculation.pvwatts_chain import SystemSpec, simulate_annual
from ..pv_calculation.uncertainty_bands import compute_uncertainty_bands
from .lead import LeadAck, LeadSubmission, submit_lead
from .limits import (
    build_limiter,
    detect_limit,
    estimate_limit,
    expert_estimate_limit,
    ingest_limit,
    lead_limit,
)
from .schemas import (
    ComparisonPVGISPayload,
    DetectRequest,
    DetectResponse,
    EconomicsPayload,
    EstimateRequest,
    EstimateResponse,
    ExpertEstimateRequest,
    ExpertEstimateResponse,
    FinancialResultPayload,
    HourlyDataPayload,
    InvestmentRangePayload,
    LossStepPayload,
    ManualIngestRequest,
    PaybackPayload,
    PRPayload,
    PVResultPayload,
    SystemRecommendationPayload,
    UncertaintyPayload,
)

# Tamaño máximo TOTAL del request multi-XML.
# Cada XML CFE ≈ 25 KB → 6 XMLs ≈ 150 KB. Damos margen 1 MB total.
MAX_XML_BYTES = 1 * 1024 * 1024
MAX_XMLS = 6
ALLOWED_XML_TYPES = frozenset({
    "application/xml",
    "text/xml",
    "application/octet-stream",  # algunos browsers mandan así
})

app = FastAPI(
    title="solarscan-mx",
    version="0.2.0.dev0",
    description="Estimador de potencial solar para techos en México",
)


@app.on_event("startup")
def _warm_geo_indices() -> None:
    """Precalienta los índices de búsqueda geo (296k localidades) al arrancar.

    Sin esto, el PRIMER `/v1/geo/search` paga ~10s construyendo el índice
    normalizado en caliente. Precargarlo aquí lo mueve al boot del Space (que
    de todos modos tarda por el build), así el primer usuario ve respuestas
    de ms. Si falla (CSV ausente), no rompe el arranque.
    """
    try:
        from ..geo.localities import _localities_index, _municipios_index

        _municipios_index()
        _localities_index()
    except Exception:  # noqa: BLE001 — best-effort warmup
        pass

# Rate limiting (slowapi). Ver `api/limits.py` para configuración.
limiter = build_limiter()
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS allowlist via env var; default localhost para dev.
_default_origins = "http://localhost:3000,http://127.0.0.1:3000"
ALLOWED_ORIGINS = [
    o.strip()
    for o in os.getenv("SOLARSCAN_ALLOWED_ORIGINS", _default_origins).split(",")
    if o.strip()
]
# Regex opcional para orígenes dinámicos (preview deployments de Vercel, cuyo
# subdominio cambia por deploy: solarscan-<hash>-<team>.vercel.app). Default
# permite los previews del proyecto sin tener que listar cada hash. Override
# vía SOLARSCAN_ALLOWED_ORIGIN_REGEX. Caveat #6 (UX audit 2026-05-31).
# Anclas ^...$ OBLIGATORIAS: Starlette valida con re.match (ancla inicio pero
# NO fin), así que sin `$` un origen tipo
# `https://solarscan-x-marxs-projects-y.vercel.app.evil.com` haría bypass de
# CORS (suffix injection). Detectado en peer review Gemini 2026-05-31.
ALLOWED_ORIGIN_REGEX = os.getenv(
    "SOLARSCAN_ALLOWED_ORIGIN_REGEX",
    r"^https://solarscan-[a-z0-9-]+-marxs-projects-[a-z0-9]+\.vercel\.app$",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=ALLOWED_ORIGIN_REGEX,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


def _compute_economics(
    annual_pv_kwh: float,
    annual_consumption_kwh: float | None,
    category_str: str | None,
    dac_region: str | None,
    observed_mxn_per_kwh: float | None = None,
) -> EconomicsPayload:
    """Calcula factura/ahorro CFE si hay datos suficientes; si no, payload informativo.

    Prioridad: si `observed_mxn_per_kwh` se envía, se usa como tarifa plana
    (BLOCKER 5 Camino D — la realidad del recibo > tabla mensual CFE).
    Sino, cae al dataset estático con bloques escalonados.
    """
    if annual_consumption_kwh is None:
        return EconomicsPayload(
            note=(
                "Para calcular ahorro CFE: envía annual_consumption_kwh + "
                "tariff_category (1, 1A–1F, DAC + dac_region si aplica), O bien "
                "observed_mxn_per_kwh derivado de tu recibo CFDI."
            )
        )

    if observed_mxn_per_kwh is not None:
        # Camino D — tarifa observada del recibo del usuario.
        try:
            savings, bill_without, bill_with = annual_savings_with_observed_rate(
                annual_consumption_kwh=annual_consumption_kwh,
                annual_pv_kwh=annual_pv_kwh,
                observed_mxn_per_kwh=observed_mxn_per_kwh,
            )
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e)) from e
        return EconomicsPayload(
            annual_savings_mxn=round(savings, 2),
            annual_bill_without_pv_mxn=round(bill_without, 2),
            annual_bill_with_pv_mxn=round(bill_with, 2),
            tariff_category=category_str,
            dac_region=dac_region,
            tariff_dataset_source=(
                f"observed_rate · {observed_mxn_per_kwh:.4f} MXN/kWh "
                "(derivado del recibo del usuario)"
            ),
            note=(
                "Tarifa derivada del recibo CFE del usuario (modelo plano). "
                "Modelo PV con incertidumbre +13–33% vs PVGIS server-side."
            ),
        )

    if category_str is None:
        return EconomicsPayload(
            note=(
                "Para calcular ahorro CFE: envía annual_consumption_kwh + "
                "tariff_category (1, 1A–1F, DAC + dac_region si aplica), O bien "
                "observed_mxn_per_kwh derivado de tu recibo CFDI."
            )
        )

    try:
        category = TariffCategory(category_str)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=f"tariff_category inválida: {e}") from e

    if category == TariffCategory.DAC and not dac_region:
        raise HTTPException(
            status_code=422,
            detail="DAC requiere dac_region (Baja California, Central, Noroeste, …).",
        )

    dataset = get_default_dataset()
    try:
        savings, bill_without, bill_with = annual_savings_with_pv_mxn(
            annual_consumption_kwh=annual_consumption_kwh,
            annual_pv_kwh=annual_pv_kwh,
            dataset=dataset,
            category=category,
            dac_region=dac_region,
        )
    except (ValueError, KeyError) as e:
        raise HTTPException(status_code=422, detail=str(e)) from e

    return EconomicsPayload(
        annual_savings_mxn=round(savings, 2),
        annual_bill_without_pv_mxn=round(bill_without, 2),
        annual_bill_with_pv_mxn=round(bill_with, 2),
        tariff_category=category.value,
        dac_region=dac_region,
        tariff_dataset_source=f"{dataset['source']} · {dataset['month']} {dataset['year']}",
        note="Modelo PV con incertidumbre +13–33% vs PVGIS server-side (revisión PV pendiente).",
    )


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "solarscan-mx"}


@app.get("/v1/geo/states")
def geo_states() -> dict[str, list[dict]]:
    """Sprint G2: lista las 32 entidades federativas con su centroide.

    Sin rate limit — datos estáticos en memoria, ~3 KB de respuesta.
    """
    from ..geo.localities import list_states
    return {
        "states": [
            {"inegi_key": s.inegi_key, "name": s.name, "lat": s.lat, "lon": s.lon}
            for s in list_states()
        ],
    }


@app.get("/v1/geo/municipalities")
def geo_municipalities(state: str) -> dict[str, list[dict]]:
    """Sprint G2: municipios de un estado. Param `state` = clave INEGI 2 dígitos."""
    from ..geo.localities import list_municipalities
    munis = list_municipalities(state)
    if not munis:
        raise HTTPException(status_code=404, detail=f"Estado '{state}' sin municipios o clave inválida")
    return {
        "municipalities": [
            {
                "inegi_key": m.inegi_mun_key,
                "name": m.mun_name,
                "lat": m.lat,
                "lon": m.lon,
                "centroid_source": m.centroid_source,
            }
            for m in munis
        ],
    }


@app.get("/v1/geo/search")
def geo_search(q: str, limit: int = 10) -> dict[str, list[dict]]:
    """Sprint G2: búsqueda fuzzy por nombre de municipio o estado.

    Devuelve hasta `limit` resultados (max 25). Ranking: prefix match en
    municipio > substring match en municipio > substring match en estado.
    """
    from ..geo.localities import search
    capped_limit = max(1, min(int(limit), 25))
    results = search(q, limit=capped_limit)
    return {
        "results": [
            {
                "state_key": r.inegi_state_key,
                "state_name": r.state_name,
                "mun_key": r.inegi_mun_key,
                "mun_name": r.mun_name,
                "full_name": r.full_name,
                "lat": r.lat,
                "lon": r.lon,
                "centroid_source": r.centroid_source,
                "loc_key": getattr(r, "loc_key", ""),
                "loc_name": getattr(r, "loc_name", ""),
            }
            for r in results
        ],
    }


@app.post("/estimate", response_model=EstimateResponse)
@limiter.limit(estimate_limit())
def estimate(request: Request, req: EstimateRequest) -> EstimateResponse:
    """Estima generación PV anual y ahorro CFE para un punto en México."""
    try:
        req.ensure_in_mexico()
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e

    system = SystemSpec(
        capacity_kw=req.capacity_kw,
        tilt_deg=req.tilt_deg,
        azimuth_deg=req.azimuth_deg,
    )

    try:
        tmy = get_tmy(req.lat, req.lon)
        pv_result = simulate_annual(req.lat, req.lon, system, tmy)
    except Exception as e:
        raise HTTPException(
            status_code=502,
            detail=f"Error contactando PVGIS o calculando PV: {e}",
        ) from e

    economics = _compute_economics(
        annual_pv_kwh=pv_result.annual_kwh,
        annual_consumption_kwh=req.annual_consumption_kwh,
        category_str=req.tariff_category,
        dac_region=req.dac_region,
        observed_mxn_per_kwh=req.observed_mxn_per_kwh,
    )

    system_rec = recommend_system(req.capacity_kw)
    investment = estimate_investment(req.capacity_kw)
    payback_payload: PaybackPayload | None = None
    financial_payload: FinancialResultPayload | None = None
    if economics.annual_savings_mxn and economics.annual_savings_mxn > 0:
        payback = estimate_payback(economics.annual_savings_mxn, investment)
        payback_payload = PaybackPayload(
            payback_years_low=payback.payback_years_low,
            payback_years_high=payback.payback_years_high,
            note=payback.note,
        )
        if req.financial is not None:
            try:
                fin_defaults = FinancialInputs()
                fin_inputs = FinancialInputs(
                    discount_rate=req.financial.discount_rate or fin_defaults.discount_rate,
                    electricity_inflation_rate=req.financial.electricity_inflation_rate
                    if req.financial.electricity_inflation_rate is not None
                    else fin_defaults.electricity_inflation_rate,
                    system_lifetime_years=req.financial.system_lifetime_years
                    or fin_defaults.system_lifetime_years,
                    annual_degradation=req.financial.annual_degradation
                    if req.financial.annual_degradation is not None
                    else fin_defaults.annual_degradation,
                )
                fin_result = compute_financials(
                    investment_mxn=investment.mid_mxn,
                    annual_savings_mxn=economics.annual_savings_mxn,
                    inputs=fin_inputs,
                )
            except ValueError as e:
                raise HTTPException(status_code=422, detail=str(e)) from e
            financial_payload = FinancialResultPayload(
                npv_mxn=fin_result.npv_mxn,
                irr_percent=fin_result.irr_percent,
                breakeven_year=fin_result.breakeven_year,
                cumulative_savings_lifetime_mxn=fin_result.cumulative_savings_lifetime_mxn,
                discount_rate_used=fin_result.inputs.discount_rate,
                electricity_inflation_rate_used=fin_result.inputs.electricity_inflation_rate,
                system_lifetime_years_used=fin_result.inputs.system_lifetime_years,
                annual_degradation_used=fin_result.inputs.annual_degradation,
                source=fin_result.source,
            )

    return EstimateResponse(
        location={"lat": req.lat, "lon": req.lon},
        pv=PVResultPayload(
            annual_kwh=round(pv_result.annual_kwh, 1),
            specific_yield_kwh_per_kw=round(pv_result.specific_yield_kwh_per_kw, 1),
            capacity_factor=round(pv_result.capacity_factor, 4),
            # L3 — distribución mensual real (PVGIS hourly→monthly).
            # Si el motor no devolvió 12 valores (caso edge: TMY incompleto),
            # mandamos None para que el cliente use fallback sintético.
            monthly_kwh=(
                [round(v, 1) for v in pv_result.monthly_kwh]
                if len(pv_result.monthly_kwh) == 12
                else None
            ),
        ),
        system=SystemRecommendationPayload(
            panels_recommended=system_rec.panels_recommended,
            panel_watts_assumed=system_rec.panel_watts_assumed,
            source=system_rec.source,
        ),
        investment=InvestmentRangePayload(
            low_mxn=investment.low_mxn,
            mid_mxn=investment.mid_mxn,
            high_mxn=investment.high_mxn,
            range_per_kwp_mxn_low=investment.range_per_kwp_mxn_low,
            range_per_kwp_mxn_high=investment.range_per_kwp_mxn_high,
            source=investment.source,
        ),
        payback=payback_payload,
        financial=financial_payload,
        economics=economics,
    )


@app.post("/v1/expert-estimate", response_model=ExpertEstimateResponse)
@limiter.limit(expert_estimate_limit())
def expert_estimate(
    request: Request, req: ExpertEstimateRequest
) -> ExpertEstimateResponse:
    """Endpoint para evaluación por experto PV.

    Devuelve la cascada de pérdidas instrumentada + PR (tradicional y
    weather-corrected IEC 61724-1:2021) + bandas P50/P90/P95 (IEA PVPS
    T13-18) + comparativa contra PVGIS server-side + hourly data opcional
    + supuestos echo + citas de fuentes + hash de inputs para
    reproducibilidad. NO requiere autenticación pero rate-limit 10rpm.
    """
    import hashlib
    import json

    try:
        req.ensure_in_mexico()
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    # Hidratar LossesAssumptions con overrides del request
    base = LossesAssumptions()
    a = req.assumptions
    if a is not None:
        overrides = {
            k: v for k, v in a.model_dump(exclude_unset=True).items()
            if v is not None and hasattr(base, k)
        }
        assumptions = LossesAssumptions(**{**base.__dict__, **overrides})
    else:
        assumptions = base

    # Correr cadena instrumentada
    tmy = get_tmy(req.lat, req.lon)
    breakdown = instrumented_simulate(
        lat=req.lat,
        lon=req.lon,
        capacity_kw=req.capacity_kw,
        tilt_deg=req.tilt_deg,
        azimuth_deg=req.azimuth_deg,
        tmy=tmy,
        assumptions=assumptions,
    )

    # PR — estimación T_cell promedio (proxy hasta exponer T_cell hourly real)
    t_cell_avg_proxy = float(tmy["temp_air"].mean()) + 10.0  # +10°C típico módulo
    poa_total_kwh_per_m2 = breakdown.steps[1].value_kwh / req.capacity_kw
    pr = compute_pr(
        ac_annual_kwh=breakdown.annual_kwh_final,
        poa_annual_kwh_per_m2=poa_total_kwh_per_m2,
        capacity_kw=req.capacity_kw,
        t_cell_avg_c=t_cell_avg_proxy,
        gamma_pdc=assumptions.gamma_pdc,
    )

    # Uncertainty
    sigma_kwargs: dict = {}
    if a is not None:
        for src, dst in [
            ("sigma_resource_percent", "sigma_resource_percent"),
            ("sigma_transposition_percent", "sigma_transposition_percent"),
            ("sigma_soiling_percent", "sigma_soiling_percent"),
            ("sigma_degradation_percent", "sigma_degradation_percent"),
        ]:
            v = getattr(a, src)
            if v is not None:
                sigma_kwargs[dst] = v
    uncertainty = compute_uncertainty_bands(
        p50_kwh=breakdown.annual_kwh_final, **sigma_kwargs
    )

    # Comparativa PVGIS server-side
    pvgis_result = simulate_annual_pvgis_server(
        lat=req.lat,
        lon=req.lon,
        system=SystemSpec(
            capacity_kw=req.capacity_kw,
            tilt_deg=req.tilt_deg,
            azimuth_deg=req.azimuth_deg,
        ),
    )
    delta_kwh = breakdown.annual_kwh_final - pvgis_result.annual_kwh
    delta_pct = (
        (delta_kwh / pvgis_result.annual_kwh * 100)
        if pvgis_result.annual_kwh > 0 else 0.0
    )
    comparison = ComparisonPVGISPayload(
        annual_kwh=pvgis_result.annual_kwh,
        delta_kwh_vs_local=delta_kwh,
        delta_percent_vs_local=delta_pct,
        note=(
            "Bias positivo = nuestro modelo sobreestima vs PVGIS server-side. "
            "Ver TIJUANA-GAP-INVESTIGATION.md para hipótesis."
        ),
    )

    # Hourly data — pendiente de instrumentar poa_w_m2 y ac_kw desde
    # `instrumented_simulate`. Hasta que esté listo, rechazamos el flag
    # con HTTP 501 en vez de devolver arrays sintéticos de ceros
    # (envenenamiento de datos al experto PV — ver AUDIT-FULL-2026-05-16.md
    # bloqueante #1). El experto puede usar el endpoint /estimate con
    # tools/zero_loss_comparison.py para análisis hourly por ahora.
    if req.include_hourly:
        raise HTTPException(
            status_code=501,
            detail=(
                "include_hourly=true aún no implementado: "
                "poa_w_m2 y ac_kw requieren instrumentación adicional de "
                "pvlib ModelChain.results no disponible en esta versión. "
                "Pendiente en sprint futuro. "
                "Para análisis hourly, ver tools/ en el repo."
            ),
        )
    hourly_payload: HourlyDataPayload | None = None

    # Echo de assumptions usadas
    assumptions_echo = {
        "soiling_percent": assumptions.soiling_percent,
        "shading_uniform_percent": assumptions.shading_uniform_percent,
        "mismatch_percent": assumptions.mismatch_percent,
        "wiring_dc_percent": assumptions.wiring_dc_percent,
        "connections_percent": assumptions.connections_percent,
        "lid_percent": assumptions.lid_percent,
        "nameplate_percent": assumptions.nameplate_percent,
        "availability_percent": assumptions.availability_percent,
        "dc_ac_ratio": assumptions.dc_ac_ratio,
        "inverter_efficiency_percent": assumptions.inverter_efficiency_percent,
        "albedo": assumptions.albedo,
        "degradation_percent_per_year": assumptions.degradation_percent_per_year,
        "gamma_pdc": assumptions.gamma_pdc,
        "transposition_model": assumptions.transposition_model,
        "iam_model": assumptions.iam_model,
        "spectral_model": assumptions.spectral_model,
        "cell_temp_model": assumptions.cell_temp_model,
        "shading_mode": assumptions.shading_mode,
    }

    # Hash de inputs para reproducibilidad
    case_input = {
        "lat": req.lat,
        "lon": req.lon,
        "capacity_kw": req.capacity_kw,
        "tilt_deg": req.tilt_deg,
        "azimuth_deg": req.azimuth_deg,
        "assumptions": assumptions_echo,
    }
    case_hash = hashlib.sha256(
        json.dumps(case_input, sort_keys=True).encode()
    ).hexdigest()

    return ExpertEstimateResponse(
        pv={
            "annual_kwh": breakdown.annual_kwh_final,
            "specific_yield_kwh_per_kw": (
                breakdown.annual_kwh_final / req.capacity_kw
            ),
            "capacity_factor": (
                breakdown.annual_kwh_final / (req.capacity_kw * 8760)
            ),
            "pr_traditional": pr.pr_traditional,
            "pr_weather_corrected": pr.pr_weather_corrected,
        },
        losses_waterfall=[
            LossStepPayload(
                step=s.step, label=s.label, value_kwh=s.value_kwh,
                delta_percent=s.delta_percent, model_applied=s.model_applied,
                source_citation=s.source_citation,
            )
            for s in breakdown.steps
        ],
        pr=PRPayload(
            pr_traditional=pr.pr_traditional,
            pr_weather_corrected=pr.pr_weather_corrected,
            y_f=pr.y_f, y_r=pr.y_r,
            t_cell_avg_c=pr.t_cell_avg,
            ck_correction=pr.ck_correction,
        ),
        uncertainty=UncertaintyPayload(
            p50_kwh=uncertainty.p50_kwh,
            p90_kwh=uncertainty.p90_kwh,
            p95_kwh=uncertainty.p95_kwh,
            sigma_total_percent=uncertainty.sigma_total_percent,
            breakdown=uncertainty.breakdown,
            method=uncertainty.method,
            citation=uncertainty.citation,
        ),
        comparison_pvgis_server=comparison,
        hourly_data=hourly_payload,
        assumptions_used=assumptions_echo,
        engine={
            "name": "pvlib",
            "model": "pvwatts_chain (instrumented)",
            "transposition_model": assumptions.transposition_model,
            "iam_model": assumptions.iam_model,
            "cell_temp_model": assumptions.cell_temp_model,
            "spectral_model": assumptions.spectral_model,
        },
        sources_citations=[
            "NREL TR-6A20-62641 — PVWatts v5 Manual",
            "IEC 61724-1:2021 — Photovoltaic system performance",
            "IEA PVPS Task 13 Report 18 — Uncertainties in Yield Assessments",
            "Perez et al. 1990, Solar Energy 44(5):271",
            "Jordan & Kurtz 2012, Prog. Photovolt. Res. Appl. 21:12",
            "Holmgren, Hansen, Mikofski 2018, JOSS 3(29):884 (pvlib)",
        ],
        case_signature_sha256=case_hash,
    )


@app.post("/detect", response_model=DetectResponse)
@limiter.limit(detect_limit())
def detect(request: Request, req: DetectRequest) -> DetectResponse:
    """Detecta techos en un bbox vía OSM y reporta área total + aprovechable.

    `usable_area_m2` suma las áreas de polígonos ≥50 m² (criterio empírico de
    techo viable para PV residencial). Cachea respuestas Overpass localmente
    con TTL 7 días para mitigar rate-limit (key normalizada a 4 decimales).
    """
    try:
        bbox = BoundingBox(
            west=req.bbox.west,
            south=req.bbox.south,
            east=req.bbox.east,
            north=req.bbox.north,
        )
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e

    try:
        result = detect_buildings(bbox)
    except OutsideMexicoError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e
    except DetectionEmptyError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e

    return DetectResponse(**result)


@app.get("/legal/aviso-privacidad", response_model=AvisoPrivacidad)
def aviso_privacidad() -> AvisoPrivacidad:
    """Texto del Aviso de Privacidad (LFPDPPP) para mostrar antes de uploads."""
    return AvisoPrivacidad(
        version="2026-05-08",
        text=AVISO_PRIVACIDAD_TEXT,
        contact_email="marx@mdconsultoria.mx",
    )


@app.post("/ingest/cfe-xml", response_model=CFEReceiptExtraction)
@limiter.limit(ingest_limit())
async def ingest_cfe_xml(
    request: Request,
    files: list[UploadFile] = File(  # noqa: B008
        ...,
        description="1-6 XML CFDI de recibos CFE (uno por bimestre, descarga "
        "desde app.cfe.mx Mi Espacio → CFECONTIGO).",
    ),
    consent: bool = Form(  # noqa: B008
        ...,
        description="Confirmación opt-in del Aviso de Privacidad (LFPDPPP).",
    ),
) -> CFEReceiptExtraction:
    """Parsea uno o más XML CFDI de CFE en memoria y devuelve extracción consolidada.

    El parseo es 100% local con `xml.etree`: no se transmite a ningún proveedor
    externo, no se persiste a disco/DB. Ver `/legal/aviso-privacidad`.
    """
    if not consent:
        raise HTTPException(
            status_code=422,
            detail="Debes aceptar el Aviso de Privacidad antes de subir XMLs.",
        )

    if not files:
        raise HTTPException(status_code=422, detail="Se requiere al menos 1 XML.")
    if len(files) > MAX_XMLS:
        raise HTTPException(
            status_code=422,
            detail=f"Máximo {MAX_XMLS} XMLs por petición (recibí {len(files)}).",
        )

    xml_bytes_list: list[bytes] = []
    total_bytes = 0
    for f in files:
        if f.content_type and f.content_type not in ALLOWED_XML_TYPES:
            raise HTTPException(
                status_code=415,
                detail=(
                    f"Tipo de archivo no soportado: {f.content_type}. "
                    f"Permitidos: {sorted(ALLOWED_XML_TYPES)}"
                ),
            )
        data = await f.read()
        total_bytes += len(data)
        if total_bytes > MAX_XML_BYTES:
            raise HTTPException(
                status_code=413,
                detail=f"Tamaño total excede {MAX_XML_BYTES // (1024 * 1024)} MB.",
            )
        xml_bytes_list.append(data)

    try:
        return parse_cfdi_xmls(xml_bytes_list)
    except CFDIParseError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e


@app.post("/lead", response_model=LeadAck)
@limiter.limit(lead_limit())
def lead(request: Request, submission: LeadSubmission) -> LeadAck:
    """Captura opcional de contacto para conectar con instalador.

    LFPDPPP compliant:
    - `consent_accepted=True` obligatorio (sino HTTP 422)
    - SIN storage por default: solo logs sin PII
    - El `lead_id` UUIDv4 retornado es solo de referencia (no hay BD)

    Ver `/legal/aviso-privacidad` y el módulo `api.lead` para detalles.
    """
    try:
        return submit_lead(submission)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e


@app.post("/ingest/cfe-manual", response_model=CFEReceiptExtraction)
@limiter.limit(ingest_limit())
def ingest_cfe_manual(request: Request, req: ManualIngestRequest) -> CFEReceiptExtraction:
    """Captura manual del recibo CFE para usuarios sin XML.

    Convierte la entrada en el mismo `CFEReceiptExtraction` que `/ingest/cfe-xml`,
    marcando los períodos como `data_source='html'`. No persiste nada a disco.
    """
    history = [
        ConsumptionPeriod(
            period_label=p.period_label,
            year=p.year,
            month_end=p.month_end,
            kwh=p.kwh,
            data_source="html",
        )
        for p in req.periods
    ]

    extraction = CFEReceiptExtraction(
        tariff_category=req.tariff_category,
        tariff_category_confidence="medium",
        state=req.state,
        municipality=req.municipality,
        consumption_history=history,
        notes="Captura manual sin XML CFDI — datos declarados por el usuario.",
    )
    annual, conf = extraction.derive_annual_kwh()
    extraction.estimated_annual_kwh = annual
    extraction.estimated_annual_kwh_confidence = conf
    return extraction
