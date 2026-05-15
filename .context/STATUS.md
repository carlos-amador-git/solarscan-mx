# STATUS — solarscan-mx
**Última actualización:** 2026-05-15 | **Fase activa:** /sprint-implement modo autónomo — Sprint 5A cerrado (P1.1)

## Resumen
MVP corre end-to-end: UI Next.js → FastAPI → pvlib + PVGIS. Stack 100% local
(parser XML CFDI con `xml.etree`, OSMnx, PVGIS TMY). Cero APIs de pago.
En curso: ejecución secuencial de 8 sprints autónomos en branch `sprint-implement-2026-05-15`.

## Done — Sprint 3 (2026-05-15, /sprint-implement)
- **Paso 0** — baseline check + git init + branch: 180 tests verdes, Next build 162 kB,
  `.gitignore` ampliado, commit baseline + branch `sprint-implement-2026-05-15`
- **Sprint 5A (P1.1) ↺ REWRITE 2026-05-15** — extrapolaciones detectadas y
  revertidas. Cargado dato verificable contra fuente oficial:
  - PDF Acuerdo CRE A/064/2018 extraído con `pdftotext -layout`
  - `data/cfe_divisiones_a064_2018.csv` (230 filas): municipio → división
    tarifaria (17 divisiones del Anexo Único, Tablas 25, 31, 33, 36, 38-40)
  - Cobertura textualmente verificada: NL (51 munis), Sonora (72), Yuc (todos
    los munis vía flag), CDMX (16 alcaldías repartidas en VM Sur/Centro/Norte),
    Edomex (83 entries con duplicados intencionales en 3 divisiones)
  - `economics/municipio_lookup.py`: enum `TariffDivision` + `lookup_divisions()`
    (multi-division por municipio) + `infer_by_temperature()` para 1A–1F
  - 62 tests verifican CADA municipio contra el texto del PDF
  - `scripts/extract_a064_divisions.py` permite regenerar desde el PDF
  - OCR-fix documentado: PDF dice "Útil", INEGI/oficial es "Átil" (Sonora)
  - **Versión previa (extrapolada) borrada**: el CSV original asignaba
    categorías 1/1A-1F a 73 municipios extrapolando del Acuerdo sin
    verificación textual. El A/064 NO trae ese mapeo (sólo divisiones).
- **Sprint 3B.1 (P0.8 backend)** — endpoint `/ingest/cfe-manual`:
  - `ManualIngestRequest` + `ManualPeriodEntry` en `api/schemas.py`
  - Endpoint convierte input → `CFEReceiptExtraction` con `data_source='html'`,
    `tariff_category_confidence='medium'`, deriva `estimated_annual_kwh` del histórico
  - 15 tests, **cov api/main.py 91%** (de 90%)
- **Sprint 3B.2 (P0.8 frontend)** — tabs XML/Manual:
  - `ExtractionReview.tsx` extraído del `ReceiptUploader`
  - `XmlIngestForm.tsx` nuevo (lógica dropzone aislada)
  - `ManualIngestForm.tsx` nuevo: select tariff + state/muni opc + 6 inputs kWh
  - `ReceiptUploader.tsx` reescrito como wrapper con tabs + consent global
  - `postCfeManual()` añadido a `lib/api.ts`
  - Build verde, **First Load 163 kB** (de 162, < 180 kB target)
- **Sprint 3A (P0.6)** — disclaimer UI sesgo PV:
  - `EstimateDisclaimer.tsx` colapsable, amber-50 sutil con +13–33% en header
  - Expandible muestra ciudades de calibración + recomendación de descuento
  - Integrado en `EstimatorForm.tsx` dentro de la card de resultados
  - Build verde, First Load **164 kB** (de 163, +1 kB)
- **Sprint 5B (P2.4)** — 4 HANDOFFs por área (Protocol v5):
  - `HANDOFF-frontend.md`, `HANDOFF-backend.md`, `HANDOFF-pv.md`,
    `HANDOFF-economics.md` (todos ≤100 líneas)
  - Estructura: capacidades, decisiones, NO disponible, tests, próximos pasos
- **Sprint 4 (P0.2)** — Playwright E2E live demo:
  - `@playwright/test` + chromium instalados
  - `web/playwright.config.ts` con dual `webServer` (uvicorn + next dev)
  - `web/e2e/full-flow.spec.ts`: 2 specs con APIs reales (PVGIS + Overpass)
    - Spec 1: home → preset Nicolás Romero → estimar → resultado + disclaimer (3.0s)
    - Spec 2: tabs XML/Manual → form manual → /ingest/cfe-manual (1.1s)
  - Screenshots de evidencia en `test-results/screenshots/`
  - Decisión: sin stubs/mocks, números en pantalla son auténticos
  - `npm run e2e` ejecuta los 2 specs en ~10s total
- **Sprint 7 (P1.4)** — Lighthouse + p95 time-to-result:
  - `bench/measure_estimate.py` con 30 muestras (10 × 3 presets) reporta
    **p95 = 40 ms** (target <10s cumplido 250×, cache PVGIS TMY caliente)
  - Lighthouse desktop: **perf 98, a11y 100, best-practices 100, SEO 100**
    (`docs/lighthouse-2026-05-15.report.html` + `.scores.json`)
  - `web/devDeps`: `lighthouse@^12.8.2`

## Done — Sprint 2 (2026-05-08, post `/sprint-implement`)
- **P0.4 Endpoint `/detect`** — cerrado:
  - `detection/cache.py` (bbox normalizado a 4 decimales, TTL 7 días, JSON)
  - `detection/detect.py` con `detect_buildings()` + cómputo área en EPSG:6372
  - Endpoint `POST /detect` con manejo Empty-BBox (HTTP 422) y OutsideMexicoError
  - 20 tests (cache jitter, hit/miss, empty, validaciones HTTP) — cobertura 97%
  - Threshold "techo aprovechable" = ≥50 m² explícito
- **P0.7 Política retención XMLs LFPDPPP** — cerrado:
  - Test `test_ingest_xml_writes_nothing_to_disk` parchea `open()` y `Path.write_*`
    con detector de modos de escritura → demuestra zero persistencia propia
  - Aviso de Privacidad ampliado con política técnica explícita
  - 9 tests verifican detector + endpoint + texto del aviso

## Done — Sprint 1 (2026-05-08)
- **P0.1 Pivote ingesta XML local** — cerrado:
  - `ingestion/cfdi_parser.py` (parser agnóstico CFDI 3.3 + 4.0, 98% cov)
  - Endpoint `POST /ingest/cfe-xml` multi-file 1-6 XMLs
  - `claude_client.py`, `prompts.py`, `extractors.py` borrados
  - Dep `anthropic` quitada de `pyproject.toml`
  - Frontend `ReceiptUploader.tsx` reescrito multi-XML, build verde 162 kB First Load
  - Aviso de Privacidad reescrito (sin Anthropic, procesamiento 100% local)
- **P0.5 Cadena ingesta → /estimate** — cerrado:
  - 2 tests integración (C1 bajo consumo, C2 alto consumo)
  - Mock de `get_tmy` y `simulate_annual` para no pegar PVGIS real
  - Verifica que `tariff_category` y `estimated_annual_kwh` derivados del XML
    alimentan correctamente al endpoint `/estimate`

## Métricas (post Sprint 5A v2 + 3B + 3A + 5B)
- **257 tests verdes** (180 → 257, +77 hoy: 62 Sprint 5A v2 + 15 Sprint 3B.1)
- **Cobertura 95%+ global** (sostenida)
- `municipio_lookup.py` 100% (nuevo), `api/main.py` **91%** (de 90%),
  `cfdi_parser.py` 98%, `detection/detect.py` 98%, `ingestion/privacy.py` 100%
- ruff clean
- Next.js build verde (162 kB First Load)

## Done — fases anteriores (2026-04-27, post-MVP F0–F8)
F1 skeleton, F2 detection (bbox/geo_validation/osm_buildings), F3 PV (pvgis_tmy/pvwatts_chain),
F4 calibration, F5 economics (TariffSchedule + climate_zones + tariff_loader + billing),
F6 API (/health + /estimate), F7 UI Next.js + Tailwind v4 + shadcn,
F8 Docker + CI matrix 3.11/3.12.

Datos CFE oficiales 2026-04 cargados en `data/cfe_tariffs_2026_abril.json`.

## Pendientes (ver SPRINTS-pending.md y PLAN-current.md v3)
- **P0.8** fallback formulario manual sin XML — 1+1 h (Sprint 3B.1 + 3B.2) ← siguiente
- **P0.6** disclaimer UI sesgo motor PV — 1 h (Sprint 3A)
- **P2.4** HANDOFFs por área (3 archivos faltantes) — 1 h (Sprint 5B)
- **P0.2** verificación E2E live demo (Playwright) — 2.5 h (Sprint 4)
- **P1.4** Lighthouse + time-to-result p95 — 1.5 h (Sprint 7)
- **P1.3** audit-full ≥80 — 1.5 h (Sprint 8, último)
- **P2.1** pvgis_server.py 0% cov — 0.5 día (diferido)
- **P2.3** validar predicciones C1/C2/C3 — bloqueado por P0.3 humano

## Blockers humanos (no avanzan vía Claude)
- **2026-04-27 ACTIVO**: revisión motor PV por experto (sesgo +13–33%). API sigue
  con `pvwatts_chain.py` local + nota de incertidumbre en respuestas. Disclaimer
  UI pendiente como P0.6.
- **2026-04-27 ACTIVO**: mapeo 2,469 municipios → categoría tarifaria CFE.
  Mitigado parcialmente por pivote XML (camino D del blocker original) — el XML
  trae `TarifaSICOM` directo. P1.1 cubre fallback para usuarios sin XML.

## Siguientes pasos (orden /sprint-implement)
1. **Sprint 3B.1** P0.8 backend `/ingest/cfe-manual` — 1 h
2. **Sprint 3B.2** P0.8 frontend tabs XML/Manual — 1 h
3. **Sprint 3A** P0.6 disclaimer UI sesgo PV — 1 h
4. **Sprint 5B** P2.4 HANDOFFs por área (4 archivos) — 1 h
5. **Sprint 4** P0.2 Playwright E2E live — 2.5 h
6. **Sprint 7** P1.4 Lighthouse + p95 — 1.5 h
7. **Sprint 8** P1.3 audit-full ≥80 — 1.5 h (último)
