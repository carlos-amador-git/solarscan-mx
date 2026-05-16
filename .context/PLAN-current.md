# PLAN v2 — Landing de Evaluación por Experto PV (post-Gemini cross-audit)

**Fecha:** 2026-05-16 | **Predecesores:** archive/PLAN-2026-05-16-pre-eval-experto.md, PLAN-current.md v1.
**Branch:** `feature/landing-eval-experto-2026-05-16` desde `main` (`ae27bfa`).
**Objetivo:** ruta `/evaluacion` que un experto en física fotovoltaica pueda usar para auditar el modelo `solarscan-mx` con UN CASO REAL, ver TODOS los supuestos, descargar los cálculos y comparar contra PVGIS. **PRECISIÓN > estética.**

> "El experto tiene que poder reproducir nuestro número con lápiz y papel — o con pvlib en su laptop."

## Cambios v1 → v2 (post-Gemini audit)

🔴 **Bloqueantes corregidos:**
1. **Cascada con orden físico correcto** (era incorrecta — soiling estaba post-inversor).
2. **UI single-page con expandables** (era wizard 4-step — el experto necesita ver el waterfall actualizarse en vivo al cambiar parámetros).
3. **Modelo de transposición difusa: Perez** (no Isotropic) — probable raíz del Tijuana gap +33%.
4. **PR weather-corrected** (IEC 61724-1:2021) además del PR tradicional — castigaba injustamente a sitios calientes (Mérida).
5. **System losses con breakdown obligatorio** (mismatch 2%, wiring DC 2%, LID 1.5%, downtime 1%, others) — el "14% bolsa" oculta errores.
6. **Soiling variable por región** (CDMX 2%, Mérida 3%, Tijuana 5%) con cita.
7. **Albedo MX-aware** — permitir 0.6+ para techos blancos / impermeabilizante.
8. **Inputs adicionales:** IAM (incidence angle modifier), shading horizon (PVGIS-horizon), spectral mismatch.
9. **Outputs adicionales:** POA_hourly, T_cell_hourly, effective_irradiance_hourly.
10. **Uncertainty RSS por categoría** (recurso/transposición/soiling/degradación) — no "8% bolsa".

🟡 **Nuevo sprint E0 — "Tijuana Gap Investigation"** antes de E1, porque corregir el bias sistemático es parte fundamental del feedback que el experto debe ver.

---

## Investigación previa (cierre 2026-05-16)

**MD-Design system** — top 3 templates aplicables (de research subagent):
1. `dashboard-pro` — layout F + `DataTable` sortable (reusar; reemplazar GSAP por Tailwind animate).
2. `form-builder` — `FormShell` + `StepIndicator` (descartado en v2 a favor de single-page; usaremos solo subcomponentes input).
3. `saas-starter` — solo `Features` grid para sección "Supuestos del modelo".

**Anti-patrones a evitar** (de `docs/arsenal-md/clone-anti-patterns.md`): AP-7 (tokens inline), AP-9 (scope <150 líneas), AP-11 (responsive 1440/768/390), AP-12 (smooth-scroll).

**Patrones de competidores a replicar:**
1. Methodology page dedicada (OhmSnap/PVWatts).
2. API pública con hourly (PVWatts v8) → `POST /v1/expert-estimate`.
3. Assumption panel editable (PVsyst).
4. Waterfall de pérdidas con ORDEN FÍSICO CORRECTO (HelioScope/PVsyst).
5. Comparación contra PVGIS server-side (mismo motor de referencia que sufrimos +13-33%).
6. **Live update** — Gemini insight: el experto quiere ver cambios al editar un slider.

**Anti-patrones a evitar:** black box (Sunroof), lead-gen disfrazado (Solfium/Enlight/Bright), precisión falsa sin incertidumbre (EnergySage).

---

## Arquitectura

### Frontend (Next.js 15) — Single-Page con Expandables

Ruta: `web/src/app/evaluacion/page.tsx` (cliente).

**Layout (Patrón F técnico):**
```
┌─────────────────────────────────────────────────────────┐
│ STICKY HEADER: 8,234 kWh/año · +14% vs PVGIS · P90: 7,1 │
├─────────────────────┬───────────────────────────────────┤
│ INPUTS (col izq)    │ OUTPUTS (col der)                 │
│ ▼ Caso              │ ┌─── Waterfall ───┐               │
│   lat/lon/preset    │ │ GHI ████████████ │              │
│ ▼ Sistema           │ │ POA ███████████  │ -4% (sombras)│
│   capacity/tilt/az  │ │ IAM ██████████   │ -2% (ángulo) │
│ ▼ Pérdidas (expand) │ │ T_cell ████████  │ -9% (calor)  │
│   sliders: 8 inputs │ │ AC ███████       │ -3% (inv+ wir│
│ ▼ Avanzado          │ └──────────────────┘               │
│   IAM/shading/spec  │ Tabla Comparativa:                │
│ ▼ Defaults+sources  │ Nuestro    | PVGIS  | Δ%         │
│   citas inline      │ 8,234      | 7,225  | +14%       │
│ [Recalcular]        │ P50/P90 bands · uncertainty       │
│                     │ [Descargar JSON/CSV/hourly]       │
└─────────────────────┴───────────────────────────────────┘
                 Methodology Section (full width)
              IEC 61724 · NREL TR-6A20-62641 · Jordan-Kurtz 2012
```

Componentes nuevos (en `web/src/components/evaluacion/`):
- `EvaluationPage.tsx` — layout 2-col + sticky header.
- `StickyResultHeader.tsx` — annual_kwh + % vs PVGIS + P90 visible siempre.
- `InputColumn.tsx` — contenedor de los 5 grupos colapsables (`<details>` nativos + Tailwind para a11y).
  - `CaseInputs.tsx` — coords + presets MX-3.
  - `SystemInputs.tsx` — capacity, tilt, azimuth, module_type, array_type.
  - `LossesInputs.tsx` — 8 sliders con breakdown:
    - `system_losses_breakdown`: mismatch (2%), wiring DC (2%), LID (1.5%), downtime (1%), shading uniform (3%), nameplate (1%), connection (0.5%), other (3%).
    - `soiling_percent` (default por región: CDMX 2%, Mérida 3%, Tijuana 5%).
    - `dc_ac_ratio` (default 1.2, range 1.0-1.4).
    - `albedo` (default 0.2 / 0.6 para techo blanco).
    - `degradation_rate_percent_per_year` (default 0.5).
  - `AdvancedInputs.tsx` — IAM model (`ashrae|sapm|martin_ruiz`), shading horizon (`flat|pvgis-horizon`), spectral mismatch (`none|first_solar_2015`), cell temp model (`sapm|faiman|pvsyst`), transposition (`perez|hay-davies|isotropic|reindl|king`).
  - `DefaultsAndSources.tsx` — lista de defaults con cita por superíndice (link a paper/doc).
- `OutputColumn.tsx`:
  - `LossesWaterfall.tsx` — SVG nativo (cero deps). Orden físico:
    `GHI → Transposición → POA → Shading → IAM → Soiling → Spectral → DC_STC → T_cell_Loss → Mismatch+LID → Wiring_DC → Inverter → Clipping → AC_Final`
  - `ComparisonPanel.tsx` — tabla: nuestro vs PVGIS-server vs |Δ%|. Bias positivo = nuestro modelo sobreestima.
  - `UncertaintyPanel.tsx` — P50/P90 bands + breakdown RSS: σ_recurso (4%), σ_transposición (3%), σ_soiling (2%), σ_degradación (1%) → σ_total = √(sum²).
  - `DownloadButtons.tsx` — JSON full + CSV con `[hour, ghi, dni, dhi, poa, t_cell, ac_kwh]` para 8760 filas.
- `MethodologySection.tsx` — sección estática full-width con citas (NREL TR-6A20-62641, IEC 61724-1:2021, Jordan-Kurtz 2012 Prog. Photovolt., Holmgren JOSS 2018, Perez 1990 Solar Energy).

i18n: namespace `evaluacion` en `web/messages/{es,en}.json`. Términos técnicos sin traducir (Performance Ratio, Soiling, Albedo, IAM, Plane-of-Array).

### Backend (FastAPI)

Nuevo endpoint `POST /v1/expert-estimate`:

**Cascada en `losses_breakdown.py` (orden físico correcto):**
```python
# 1. Irradiancia bruta del TMY
GHI, DNI, DHI = pvgis_tmy()
# 2. Transposición plano array (DEFAULT: Perez 1990)
POA = pvlib.irradiance.get_total_irradiance(model='perez', ...)
# 3. Shading (horizon o flat)
POA_shaded = POA * (1 - shading_loss)
# 4. IAM (Incidence Angle Modifier)
POA_eff_ang = pvlib.iam.<model>(aoi)
# 5. Soiling (en superficie del vidrio, ANTES de eléctrico)
POA_eff = POA_eff_ang * (1 - soiling_percent/100)
# 6. Spectral mismatch
POA_spec = POA_eff * spectral_factor
# 7. DC nominal a STC
DC_STC = P_dc_stc(POA_spec, capacity_kw)
# 8. Pérdida por temperatura célula
T_cell = pvlib.temperature.<model>(T_amb, wind, GHI)
DC_temp = DC_STC * (1 + gamma_pdc * (T_cell - 25))
# 9. Mismatch + LID + nameplate
DC_post_module = DC_temp * (1 - mismatch - LID - nameplate)/100
# 10. Wiring DC
DC_to_inverter = DC_post_module * (1 - wiring_dc/100)
# 11. Inversor
AC_pre_clip = DC_to_inverter * inverter_efficiency
# 12. Clipping (DC > P_AC_max)
AC_clipped = min(AC_pre_clip, P_AC_max)
# 13. Wiring AC + transformador (si aplica)
AC_final = AC_clipped * (1 - wiring_ac - transformer)/100
```

**Output JSON:**
```python
{
  "pv": {
    "annual_kwh": ...,
    "specific_yield_kwh_per_kw": ...,
    "capacity_factor": ...,
    "pr_iec61724_traditional": ...,         # E_AC / E_nominal
    "pr_iec61724_weather_corrected": ...    # corregido por T_cell (IEC 61724-1:2021)
  },
  "losses_waterfall": [
    {"step": "GHI", "value_kwh_per_m2": 1850, "delta_kwh_per_m2": 0, "delta_percent": 0, "model": "PVGIS-SARAH2"},
    {"step": "POA_after_transposition", "value": 1992, "delta_percent": +7.7, "model": "Perez 1990"},
    {"step": "POA_after_shading", "value": 1932, "delta_percent": -3.0, "model": "PVGIS-horizon"},
    {"step": "POA_after_IAM", "value": 1893, "delta_percent": -2.0, "model": "ASHRAE"},
    {"step": "POA_after_soiling", "value": 1855, "delta_percent": -2.0, "model": "uniform 2%"},
    {"step": "POA_after_spectral", "value": 1855, "delta_percent": 0, "model": "none"},
    {"step": "DC_STC", "value_kwh": 9275, ...},
    {"step": "DC_after_temp_loss", "value_kwh": 8438, "delta_percent": -9.0, "model": "SAPM"},
    {"step": "DC_after_mismatch_LID", "value_kwh": 8270, ...},
    {"step": "DC_after_wiring", "value_kwh": 8104, ...},
    {"step": "AC_pre_clip", "value_kwh": 7780, ...},
    {"step": "AC_after_clip", "value_kwh": 7780, ...},
    {"step": "AC_final", "value_kwh": 7780, ...}
  ],
  "uncertainty": {
    "p50_kwh": 7780,
    "p90_kwh": 7180,
    "method": "RSS por categoría (IEA PVPS T13-18)",
    "breakdown": {
      "sigma_resource_pct": 4,
      "sigma_transposition_pct": 3,
      "sigma_soiling_pct": 2,
      "sigma_degradation_pct": 1,
      "sigma_total_pct": 5.5  # √(16+9+4+1)
    }
  },
  "comparison_pvgis_server": {
    "annual_kwh": 6890,
    "delta_kwh_vs_local": +890,
    "delta_percent_vs_local": +12.9,
    "note": "Sesgo positivo = nuestro modelo sobreestima"
  },
  "hourly_data": {
    "ghi_w_m2": [8760 floats],
    "dni_w_m2": [8760 floats],
    "dhi_w_m2": [8760 floats],
    "poa_w_m2": [8760 floats],
    "t_cell_c": [8760 floats],
    "ac_kw": [8760 floats]
  },
  "assumptions_used": {...echo completo de inputs...},
  "engine": {
    "name": "pvlib",
    "version": "0.13.x",
    "transposition_model": "perez",
    "iam_model": "ashrae",
    "cell_temp_model": "sapm",
    "spectral_model": "none"
  },
  "sources_citations": [
    "NREL TR-6A20-62641 — PVWatts v5 Manual",
    "IEC 61724-1:2021 — Photovoltaic System Performance",
    "IEA PVPS Task 13 Report 18 — Uncertainties in Yield Assessments",
    "Perez, R. et al. 1990 — Solar Energy 44(5):271",
    "Jordan & Kurtz 2012 — Prog. Photovolt. Res. Appl. 21:12",
    "Holmgren, Hansen, Mikofski 2018 — JOSS 3(29):884"
  ],
  "case_signature_sha256": "..."
}
```

Reutiliza `pvwatts_chain` existente con instrumentación nueva en:
- `losses_breakdown.py` — captura cada paso de la cascada con su modelo.
- `pr_iec61724.py` — PR tradicional + weather-corrected.
- `uncertainty_bands.py` — RSS por categoría según IEA PVPS T13-18.
- `tijuana_perez_investigation.py` (Sprint E0) — test comparativo Perez vs Isotropic vs Hay-Davies para CDMX/Mérida/Tijuana.

Rate limit: 10rpm (payload mayor que /estimate).

### Datos / fuentes (cero invención)

| Param | Default | Fuente |
|-------|---------|--------|
| mismatch | 2% | NREL PVWatts v5 |
| wiring_dc | 2% | NREL PVWatts v5 |
| LID (Light-Induced Degradation) | 1.5% | NREL/SAM technical reference |
| downtime | 1% | NREL aggregate |
| shading uniform fallback | 3% | NREL aggregate (cuando no hay horizon real) |
| nameplate | 1% | NREL PVWatts v5 |
| connection | 0.5% | NREL PVWatts v5 |
| other system | 3% | NREL aggregate residencial |
| soiling CDMX/MX-Centro | 2% | Promedio Smestad et al. 2020 |
| soiling Mérida/Sureste | 3% | Coastal humid (NREL Caribbean study) |
| soiling Tijuana/NorOeste | 5% | NREL coastal+desert (BCN climate) |
| DC/AC ratio | 1.2 | NREL handbook + Aurora default |
| albedo asfalto/concreto | 0.2 | SAM default |
| albedo techo blanco MX | 0.6 | SRI ASTM E1980 white roof |
| degradation mono-Si | 0.5%/año | Jordan-Kurtz 2012 mediana |
| degradation poly-Si | 0.7%/año | Jordan-Kurtz 2012 mediana |
| σ_resource (interannual) | 4% | IEA PVPS T13-18 |
| σ_transposition | 3% | IEA PVPS T13-18 |
| σ_soiling | 2% | IEA PVPS T13-18 |
| σ_degradation | 1% | IEA PVPS T13-18 |

NO inventar valores. Si un default no tiene cita en `losses_breakdown.py`, el endpoint rechaza el override y devuelve 422.

---

## Sprints (5 sprints + E0 investigación = 14h)

### Sprint E0 — Tijuana Gap Investigation (2h)
**Propósito:** confirmar la hipótesis Gemini que el bias +33% Tijuana viene del modelo de transposición.

Archivos:
- `tools/tijuana_perez_investigation.py` (script standalone)
- `tests/pv_calculation/test_transposition_models.py`
- `.context/TIJUANA-GAP-INVESTIGATION.md` (reporte)

Acciones:
1. Correr `pvwatts_chain` para CDMX, Mérida, Tijuana con cada modelo: `isotropic`, `hay-davies`, `reindl`, `king`, `perez`.
2. Comparar resultados vs PVGIS server-side.
3. Cuantificar reducción del gap con cada modelo.
4. Decidir default DEFINITIVO (probablemente `perez`).

**Loop validación:** pytest verde + script reproducible + reporte con cifras concretas.

### Sprint E1 — Backend `losses_waterfall` + PR + uncertainty (3h)
Archivos:
- `src/solarscan_mx/pv_calculation/losses_breakdown.py` (cascada ordenada física)
- `src/solarscan_mx/pv_calculation/pr_iec61724.py` (tradicional + weather-corrected)
- `src/solarscan_mx/pv_calculation/uncertainty_bands.py` (RSS por categoría)
- `tests/pv_calculation/test_losses_breakdown.py` (8 tests)
- `tests/pv_calculation/test_pr_iec61724.py` (5 tests)
- `tests/pv_calculation/test_uncertainty_bands.py` (5 tests)

**Loop validación:** pytest ≥440 verdes + ruff 0 errors + commit + push CI verde.

### Sprint E2 — Endpoint `POST /v1/expert-estimate` (2h)
Archivos:
- `src/solarscan_mx/api/schemas.py` — `ExpertEstimateRequest/Response`.
- `src/solarscan_mx/api/main.py` — handler + rate limit 10rpm.
- `tests/api/test_expert_estimate.py` (10 tests).

**Loop validación:** pytest ≥450 + curl smoke + commit + push CI verde.

### Sprint E3 — Frontend single-page (4h)
Archivos:
- `web/src/app/evaluacion/page.tsx`
- `web/src/components/evaluacion/EvaluationPage.tsx`
- `web/src/components/evaluacion/StickyResultHeader.tsx`
- `web/src/components/evaluacion/InputColumn.tsx`
- `web/src/components/evaluacion/{Case,System,Losses,Advanced,DefaultsAndSources}Inputs.tsx`
- `web/src/lib/expertApi.ts` (POST helper con debounce 500ms para live update)
- `web/messages/es.json`, `en.json` (namespace `evaluacion`)
- 4 tests Vitest

**Loop validación:** Vitest ≥38 + npm build (bundle /evaluacion ≤200 kB) + commit + push CI verde.

### Sprint E4 — Outputs col derecha + Methodology + Downloads (3h)
Archivos:
- `web/src/components/evaluacion/OutputColumn.tsx`
- `web/src/components/evaluacion/LossesWaterfall.tsx` (SVG nativo)
- `web/src/components/evaluacion/ComparisonPanel.tsx`
- `web/src/components/evaluacion/UncertaintyPanel.tsx`
- `web/src/components/evaluacion/MethodologySection.tsx`
- `web/src/components/evaluacion/DownloadButtons.tsx`
- `web/src/lib/csvExport.ts`
- `web/e2e/evaluacion.spec.ts` (4 specs)

**Loop validación:** Playwright ≥14 verdes + Lighthouse a11y=100 en /evaluacion + commit + push CI verde + cross-audit Gemini del diff completo.

### Sprint E5 — Caso de demostración + handoff (1h)
- `.context/CASO-EVALUACION-EXPERTO.md` (Nicolás Romero 5kWp, tilt=20, az=180, con findings de E0).
- `.context/HANDOFF-experto-pv.md` (cómo abrir la URL, qué evaluar, cómo enviar feedback).
- Screenshot del waterfall + comparison vs PVGIS.
- Actualizar STATUS.md + DECISIONS.md.

---

## Gates entre sprints (loop validación rigoroso)
Cada sprint cierra SOLO si TODO esto pasa:
1. `.venv/bin/pytest -m 'not remote_data' -q` → 100% verde.
2. `cd web && npm test --silent` → 100% verde.
3. `cd web && npx playwright test --reporter=line` → 100% verde.
4. `cd web && npm run build` → bundle /evaluacion ≤200 kB Y home ≤190 kB.
5. `.venv/bin/ruff check src/ tests/` → 0 errores.
6. `git push` → CI 4/4 verdes (Python matrix, web-build, lighthouse, docker).

Si CUALQUIERA falla → fix antes del próximo sprint. No avanzar con rojos.

---

## Cross-audit pre-merge
Al cerrar E4: pasar diff completo a `/gemini review` para validación final antes de merge.

---

## Merge final
`feature/landing-eval-experto-2026-05-16` → `main` con `--no-ff` cuando:
- 6 sprints E0-E5 cerrados con CI verde.
- Cross-audit Gemini final aprobado.
- Caso demo documentado.

---

## Riesgos identificados (post-audit)
1. **Tijuana gap puede NO resolverse 100% con Perez.** Mitigación: documentar gap residual con honestidad en methodology + ofrecer al experto los hourly data para que él pueda investigar.
2. **Bundle overflow /evaluacion >200 kB** — 5 grupos colapsables + waterfall SVG + 2 paneles. Mitigación: lazy load `OutputColumn` y `MethodologySection` con `next/dynamic`.
3. **Live update con debounce 500ms** podría saturar backend si el experto mueve sliders rápido. Mitigación: rate limit 10rpm + cache 30s server-side por case_signature_sha256.
4. **Defaults sin fuente** — todos los defaults en la tabla anterior tienen cita. El endpoint devuelve 422 si se pasa un override sin fuente válida.
5. **i18n términos técnicos** — mantener EN entre paréntesis cuando ES sea ambiguo.
