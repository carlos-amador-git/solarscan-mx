# PLAN MAESTRO v3 — solarscan-mx (post-Gemini cross-audit)

**Fecha:** 2026-05-08 | **Estado:** activo | **Predecesores:** archive/PLAN-2026-04-27.md, archive/PLAN-2026-05-08-v1.md, archive/PLAN-2026-05-08-v2.md

## Cambios v2 → v3 (post-Gemini cross-audit)

| # | Cambio | Origen |
|---|--------|--------|
| A | **+ P0.6** Disclaimer UI sesgo motor PV (mientras BLOCKER humano) | Gemini gap (b) |
| B | **+ P0.7** Política retención XMLs LFPDPPP (datos fiscales no documentados) | Gemini gap (c) |
| C | **+ P0.8** Fallback formulario manual (sin XML) | Gemini gap (d) |
| D | **+ subtarea P0.1.bis** Soporte CFDI 3.3 + 4.0 (parser agnóstico versión) | Gemini gap (a) |
| E | **+ subtarea P0.4.bis** Empty-BBox handling con HTTP 422 + mensaje | Gemini sub-tarea (2) |
| F | P1.2 ground truth: blocked_by P0.4 (era paralelo) | Gemini dependencia (1) |
| G | P2.3 validación PV: blocked_by P0.3 humano (no avanza esta sesión) | Gemini dependencia (2) |
| H | P1.1 municipios: ahora también desbloquea P0.5 fallback | Gemini dependencia (3) |
| I | P1.2 prioridad sube **antes** que P1.5 (saber si detección sirve > cobertura) | Gemini reordenamiento (3) |
| J | F1 detección: target inicial **0.65**, con plan a 0.80 (SAM post-launch) | Gemini riesgo (1) |
| K | + Cache local Overpass (mitigar rate-limit) | Gemini riesgo (2) |
| L | HANDOFF-<area>.md se actualiza **durante** cada cierre, no al final | Gemini reordenamiento (2) |

## Cambios v1 → v2 (auditados en /sprint-review)

| # | Cambio | Razón |
|---|--------|-------|
| 1 | **P0.3 motor PV → BLOCKER humano (no tarea Claude)** | BLOCKERS.md dice AMARILLO; protocolo Semáforo Capacidad pausa hasta experto humano |
| 2 | **P1.1 municipios: scope reducido** | Pivote XML ya da categoría tarifaria por servicio (camino D del blocker) → P1.1 ahora solo cubre fallback para usuarios sin XML, 5 estados piloto |
| 3 | **P0.2 +30 min** instalación Playwright + browsers | Verificado: `web/package.json` no lo tiene |
| 4 | **P0.1 +1 h** reescritura `ReceiptUploader.tsx` | Frontend hoy postea PDF a endpoint que se va a borrar |
| 5 | **P2.2 absorbido en P0.1** | Cleanup es parte intrínseca del pivote, no tarea separada |
| 6 | **Dependencias explícitas (blocked_by)** | Permite paralelización segura |
| 7 | **P0.5 nuevo: validación post-pivote endpoints upstream** | El nuevo formato de extracción debe seguir alimentando `/estimate` correctamente |
| 8 | **DECISIONS.md creado según Protocol v5** | Antes no existía |

---

## Decisiones que enmarcan todo el plan

1. **NO API de pago.** Invalida extractor LLM Anthropic → pivote XML local obligatorio.
2. **Pause for human expert** activa en motor PV (sesgo +13–33%). No se cierra hasta diagnóstico externo.
3. **Demo end-to-end live** es el corte real de "MVP" — no la cobertura de tests.
4. **Sin pendientes flotantes** — cada item se cierra, se difiere a P3 con justificación, o queda en BLOCKERS humanos.

---

## Pendientes consolidados v2

### P0 — Bloquean demo / MVP defendible

| # | Pendiente | Estimación | blocked_by | Acceptance medible |
|---|-----------|-----------:|------------|--------------------|
| **P0.1** | **Pivotar ingesta a XML CFDI local** (+ borrar Anthropic + reescribir frontend) | 4.5 h | — | (1) `cfdi_parser.py` con cobertura ≥95 % parsea **CFDI 4.0 y 3.3** (parser agnóstico de versión, namespace detectado dinámicamente); (2) endpoint `/ingest/cfe-xml` acepta multi-file 1-6 XMLs; (3) `ReceiptUploader.tsx` usa multi-file dropzone; (4) `claude_client.py`, `prompts.py` borrados; (5) dep `anthropic` fuera de `pyproject.toml`; (6) `pytest` 100 % verde sin `ANTHROPIC_API_KEY` en env; (7) tests E2E validan annual filtrado para C1=256.56, C2=1622.69, C3=1436.26 ± 0.1; (8) test con XML CFDI 3.3 sintético (si no hay real) verifica retro-compat |
| **P0.6** | **Disclaimer UI sesgo motor PV** (mientras P0.3 BLOCKER) | 1 h | P0.4 | Componente `<EstimateDisclaimer />` en frontend muestra: "Estimación basada en pvlib local. Diferencia esperada vs PVGIS server-side: +13–33 % según ubicación. Pendiente revisión por experto." Visible en vista de resultados. Test render verde |
| **P0.7** | **Política retención XMLs (LFPDPPP)** | 1.5 h | P0.1 | (1) XMLs procesados en memoria, NUNCA escritos a disco/DB; (2) Aviso de Privacidad actualizado: "datos del XML CFDI: nombre, RFC del receptor, dirección, RPU se procesan en memoria temporal y no se almacenan"; (3) `redact_pii` cubre RFC y nombre antes de cualquier log; (4) Test verifica que `tempfile` o disk writes NO ocurren durante request |
| **P0.8** | **Fallback formulario manual** (usuarios sin XML) | 2 h | — | (1) En frontend, junto al dropzone XML hay tab "Capturar manualmente"; (2) Form con campos: tariff_category (select), 6 inputs kWh bimestrales, periodo más reciente; (3) POST a `/ingest/cfe-manual`; (4) Misma validación pydantic que ingesta XML; (5) Test E2E captura completa → /estimate verde |
| **P0.4** | **Endpoint `/detect`** (osm_buildings + área aprovechable + cache + empty-bbox) | 1 día | — | (1) `POST /detect {bbox}` → `{polygons: [...], total_area_m2, usable_area_m2, count_above_50m2}`; (2) `usable_area_m2 = sum(area for poly in polygons if area >= 50)` (criterio explícito); (3) test E2E sobre Nicolás Romero retorna ≥30 polígonos; (4) **Empty-BBox**: si OSM retorna 0 polígonos, HTTP 422 con mensaje "Área no soportada o sin edificaciones mapeadas en OSM"; (5) **Cache local Overpass**: respuestas Overpass cacheadas por bbox normalizado, TTL 7 días, mitiga rate-limit; (6) cobertura del endpoint ≥85 %; (7) latencia p95 medida y reportada |
| **P0.5** | **Validación cadena ingesta → /estimate** | 1 h | P0.1 | (1) Test integración: parsear XML real → enviar payload a `/estimate` con `tariff_category` y `annual_consumption_kwh` derivados → respuesta 200 + `annual_savings_mxn` calculado; (2) los 3 services C1/C2/C3 producen estimaciones distintas (no constante) |
| **P0.2** | **Verificación E2E live demo** | 2.5 h | P0.1, P0.4, P0.5 | (1) Playwright instalado (`@playwright/test` + browsers); (2) test E2E recorre: home → mapa → click bbox Nicolás Romero → upload 3 XMLs → ver `annual_savings_mxn`; (3) screenshot en cada paso; (4) corre en `npm run e2e` sin errores |
| **P0.3** | ~~Resolver blocker motor PV~~ | **BLOCKER humano** | (experto PV externo) | Sale de ruta crítica de Claude. Documento listo en `.context/REVISION-MODELOS-PV.md`; el usuario consigue experto. Mientras: API sigue usando pvwatts_chain.py con disclaimer en `notes` |

### P1 — Cierran promesas del plan original al BID

| # | Pendiente | Estimación | blocked_by | Acceptance medible |
|---|-----------|-----------:|------------|--------------------|
| P1.1 | **Mapeo municipio → tarifa CFE** (scope reducido a 5 estados piloto) | 0.5 día | — | CSV con 5 estados (CDMX, Edomex, Yuc, Sonora, NL) y sus municipios → categoría. Heurística temperatura CONAGUA documentada para el resto. El XML pivote (P0.1) cubre el caso ideal; P1.1 es fallback para `/ingest/cfe-manual` y `/estimate` cuando XML no trae región explícita |
| P1.2 | **Ground truth detección** (≥30 polígonos anotados Nicolás Romero) | 1 día | **P0.4** | Anotación manual usuario (0.5 d) + integración (0.5 d). **F1 target inicial 0.65** en zona piloto (subir a 0.80 con SAM post-launch); reportado en `calibration/`. Sube **antes** que P1.5 (saber si detección sirve es prioritario sobre cobertura de tests) |
| P1.5 | **Cobertura `api/main.py` ≥90 %** | 0.5 día | P0.4, **P1.2** | Tests cubren rutas de error y la nueva ruta `/detect`. `pytest --cov` reporta ≥90 % en ese archivo |
| P1.4 | **Lighthouse + time-to-result p95<10s** | 0.5 día | P0.2 | (1) Reporte Lighthouse ≥85 perf, ≥95 a11y guardado en `docs/lighthouse-2026-05.html`; (2) script `bench/measure_estimate.py` con 10 muestras, p95 <10 s |
| P1.3 | **Score audit-full ≥80** | 0.5 día | P0+P1 cerrados | `/audit-full` corre, genera `AUDIT-FULL-2026-05-XX.md`, score ≥80. Es el ÚLTIMO paso |

### P2 — Deuda técnica

| # | Pendiente | Estimación | blocked_by | Acceptance medible |
|---|-----------|-----------:|------------|--------------------|
| P2.1 | **`pvgis_server.py`** 0 % cov | 0.5 día | — | Decidir uso → si se usa: tests E2E mock; si no: archivo borrado |
| P2.3 | **Validar predicciones PV vs C1/C2/C3 reales** | 1 día | P0.1, **P0.3 humano** | Para cada cuenta: alimentar `annual_consumption_kwh` derivado del XML al `/estimate`, comparar `annual_bill_without_pv_mxn` predicho vs `current_period_amount_mxn × 6`. Reporte `% error`. **No avanza esta sesión** porque depende del experto PV (P0.3); resultado sería inválido por sesgo no resuelto |
| P2.4 | **HANDOFF por área** (Protocol v5) | 1 h | — | `HANDOFF-frontend.md`, `HANDOFF-backend.md`, `HANDOFF-ingesta.md`, `HANDOFF-pv.md`, ≤100 líneas c/u |

### P3 — Diferidos con justificación

| # | Item | Justificación |
|---|------|---------------|
| P3.1 | SAM via API externa | OSM da F1 esperado >0.80 zona urbana. Esperar P1.2 ground truth. |
| P3.2 | NPV / IRR / leasing | Out-of-scope explícito plan original. |
| P3.3 | Multi-país | México v1. Arquitectura ya extensible. |
| P3.4 | Predicción climática futuro | TMY estático suficiente MVP. |
| P3.5 | Mapeo INEGI completo 2,469 municipios | Imposible 1 día. P1.1 cubre los 5 estados con mayor demanda. |

---

## Ruta crítica revisada (con paralelismo)

```
HOY (sesión actual):
  P0.1 (4 h)  ──┐
                ├──── P0.5 (1 h) ──── P0.2 (2.5 h)
  P0.4 (1 d)  ──┘                            │
                                             │
DESPUÉS:                                     │
  P1.5 (0.5 d) ←── depende P0.4              │
  P1.4 (0.5 d) ←── depende P0.2 ─────────────┘

PARALELIZABLES (sin bloqueo):
  P1.1 (0.5 d), P1.2 (1 d), P2.1 (0.5 d), P2.3 (1 d), P2.4 (1 h)

ÚLTIMO:
  P1.3 audit-full (0.5 d) ←── todo lo P0+P1

BLOQUEOS HUMANOS (no Claude):
  P0.3 motor PV (espera experto externo)
```

**Ruta crítica solo Claude:** P0.1 → P0.5 → P0.2 → P1.4 → P1.3 = ~2 días con paralelización vs 6.5 días serial.

---

## Métricas de cierre por área

| Área | Hoy | Cierre |
|------|----:|------:|
| Tests | 141 verdes | ≥160 (E2E XML real + Playwright) |
| Cobertura global | 91 % | ≥92 % |
| Cobertura ingestion/ | 91 % | ≥95 % (post-pivote) |
| Cobertura api/main.py | 72 % | ≥90 % |
| Cobertura pvgis_server.py | 0 % | ≥80 % o eliminado |
| Demo E2E live | nunca | Playwright verde + screenshots |
| Audit-full score | n/d | ≥80 |
| Lighthouse perf | n/d | ≥85 |
| Lighthouse a11y | n/d | ≥95 |
| Time-to-result p95 | n/d | <10 s |
| Polígonos anotados | 0 | ≥30 |
| F1 detección | sin medir | ≥0.80 |
| Dep `anthropic` en pyproject | sí | NO |
| Endpoint `/detect` | no existe | live |
| `ReceiptUploader.tsx` multi-XML | no | sí |

## Reglas anti-pérdida

1. Cada item cerrado se mueve a `archive/` con fecha
2. STATUS.md ≤100 líneas (Protocol v5)
3. HANDOFF-<area>.md ≤100 líneas
4. Diferir item P0/P1 → exige justificación en P3
5. Nuevo pendiente descubierto durante ejecución → al plan, no al éter
6. Si CFDI v3.3 aparece en datos reales → P0.1 amplía cobertura, no se ignora

---

## Adendum 2026-05-15 · Plan Estratégico post-investigación competencia

**Plan activo:** `.context/PLAN-ESTRATEGICO-2026-05-15.md` (referencia completa).
**Base de investigación:** `.context/INVESTIGACION-COMPETENCIA-2026-05-15.md` (10 competidores).

**Distintivo elegido:** "El estimador solar más honesto y trazable de México. Open source, datos oficiales verificables, API pública gratuita."

**Ejecución autónoma (orden fijo):**

| # | Sprint | Objetivo | Esfuerzo | Criterio aceptación |
|---|--------|----------|---------:|---------------------|
| A1 | Outputs paneles + payback + costo | `api/schemas.py`, `api/main.py`, frontend result card | 1.5h | Response añade 3 campos, tests verdes, fuente costo MXN/kWp citada |
| A2 | TrustCard en home | `web/app/page.tsx`, nuevo `TrustCard.tsx` | 1h | 3 íconos lucide-react, sin emojis, Lighthouse a11y 100 |
| B1 | Mapa Leaflet click-to-bbox | `LocationMap.tsx` integrado a EstimatorForm | 4h | Click pre-llena lat/lon, bundle <180 kB con dynamic import |
| B2 | NPV/IRR con inputs financieros | `economics/financial.py`, `FinancialForm.tsx` | 3h | Tests `test_npv_irr.py`, defaults documentados |
| B3 | Form opcional "Conectar con instalador" | `api/lead.py`, `LeadForm.tsx` | 2h | LFPDPPP compliant, consent obligatorio, sin storage default |
| B4 | Página `/api` con docs públicas | `web/app/api/page.tsx` | 2h | Ejemplos curl/JS/Python testeados, links a /docs FastAPI |

**Loop de verificación entre sprints:** `pytest` + `npm run build` + `npm run e2e` + `ruff check` + audit mini (score ≥94) + commit con Co-Authored-By.

**Target final:** audit ≥96/100, tests ≥300, Lighthouse mobile ≥95 mantenido.

**Pre-flight self-review (sustituto Gemini cross-audit):**
- ✅ Datos verificables: rango MXN/kWp citará ANES o CFE; sin invenciones.
- ✅ LFPDPPP: lead form sin storage por defecto, consent obligatorio.
- ✅ Bundle budget: 164 kB hoy + Leaflet ~150 kB → riesgo. Mitigación: `next/dynamic` lazy load.
- ⚠️ Riesgo PVGIS rate limit con NPV: NPV es cálculo puro, no requiere PVGIS extra. OK.
- ⚠️ Card "Honestidad" en home: cuidar contraste WCAG AAA, no emojis (lucide-react).

---

## Adendum 2026-05-15 v2 · Pendientes Técnicos (7 sprints C1-C7)

**Branch activo:** `pendientes-tecnicos-2026-05-15` desde `main` post-merge 74c00cf.

| # | Sprint | Objetivo | Esfuerzo | Criterio aceptación |
|---|--------|----------|---------:|---------------------|
| C1 | Env vars + .env.example | `NEXT_PUBLIC_API_BASE`, `NEXT_PUBLIC_SWAGGER_URL`, `NEXT_PUBLIC_PRIVACY_URL`, `PRIVACY_NOTICE_VERSION` | 1h | Sin placeholders en código, .env.example doc, build OK |
| C2 | Rate limiting slowapi | /estimate /detect /lead /ingest con override env var | 1.5h | Tests 429 verdes, defaults conservadores |
| C3 | CORS configurable | `SOLARSCAN_ALLOWED_ORIGINS` env var | 0.5h | Default localhost, override docu |
| C4 | Marker Leaflet self-hosted | public/leaflet/ con 3 PNGs | 0.5h | Sin dependencia CDN unpkg |
| C5 | E2E tests LocationMap + LeadForm | 2 specs nuevos | 1.5h | 5/5 specs verdes |
| C6 | CI/CD GitHub Actions | pytest + ruff + build + e2e + Lighthouse gate | 2h | Workflow corre en push, gate mobile ≥95 |
| C7 | Docker compose validado | uvicorn + next prod + healthcheck | 1.5h | `docker-compose up` sin errores, smoke OK |

**Loop de verificación:** mismo que ciclos previos. Cross-audit interna al cerrar bloque producción (C1-C4) y bloque calidad (C5-C7).

**Target final:** audit ≥95/100, tests ≥420, Lighthouse mobile ≥95 mantenido, CI verde, docker-compose up sin errores.

**Out of scope (no atacar):**
- BLOCKER 5 (tarifas MXN/kWh mensuales) — requiere decisión CEO scraping/parsing/dataset
- P0.3 motor PV (experto externo), P1.2 ground truth, A/058 mapeo

---

## Adendum 2026-05-16 · Sprint C diferido (4 sprints autónomos)

**Branch:** `sprint-c-diferido-2026-05-16` desde `main` post-merge e7f2902.

| # | Sprint | Esfuerzo | Criterio de aceptación |
|---|--------|---------:|---------------------|
| C-Vitest | Setup Vitest + tests unitarios frontend | 1.5h | ≥15 Vitest tests verdes · cubre TrustCard, LeadForm, FinancialForm, helpers `lib/` |
| C-i18n | next-intl con EN/ES + toggle header | 4h | Switch funcional · ES por default · todos los componentes traducidos |
| C-PWA | manifest + service worker + iconos | 3h | manifest.webmanifest accesible · SW cache assets · Lighthouse PWA score |
| C-Marketplace | QuoteComparison 3 cotizaciones + form | 8h | Lado-a-lado tras /estimate · sin storage · datos demo etiquetados claramente |

**Loop verificación entre sprints:** pytest + npm test (Vitest) + npm e2e + npm build + ruff + commit + push (CI verde) antes de siguiente sprint.

**Target final:** audit ≥95, tests Python ≥425 + Vitest ≥15, Lighthouse mobile a11y=100, bundle home <190 kB, CI 5/5 verde.

**Riesgos identificados (pre-flight self-audit):**
- C-i18n puede tocar 12+ archivos → riesgo de regresión a11y; mitigación: Vitest después de cada componente
- C-PWA service worker puede romper dev mode → mitigación: registrar solo en producción
- C-Marketplace 8h es la pieza más grande → si hay desvío >25%, parar y replanificar
