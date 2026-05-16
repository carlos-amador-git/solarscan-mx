# SPRINTS PENDIENTES — solarscan-mx
**Generado:** 2026-05-08 desde PLAN-current.md v3 | **Estado:** activo

Subdivisión de los pendientes P0/P1/P2 en sprints de 1-3 h con archivos
explícitos y criterios medibles. Sprint 1 (P0.1 + P0.5) ya cerrado.

---

## Sprint 2A — Endpoint `/detect` con cache (3 h) [P0.4]

**Objetivo:** exponer detección de techos OSM como endpoint HTTP, con manejo
de caso vacío y caché agresivo para mitigar rate-limit Overpass.

**Archivos a tocar:**
- `src/solarscan_mx/detection/osm_buildings.py` — agregar wrapper público
  `detect_buildings(bbox)` que devuelve dict listo para serializar
- `src/solarscan_mx/detection/cache.py` — NUEVO. Cache local en parquet por
  bbox normalizado (TTL 7 días)
- `src/solarscan_mx/api/main.py` — agregar `POST /detect`
- `src/solarscan_mx/api/schemas.py` — agregar `DetectRequest`, `DetectResponse`
- `tests/integration/test_detect.py` — NUEVO. Tests con mock Overpass

**Criterio de aceptación:**
1. `POST /detect {bbox: {south, west, north, east}}` retorna `{polygons: [], total_area_m2, usable_area_m2, count_above_50m2}`
2. `usable_area_m2 = sum(area for poly in polygons if area >= 50)`
3. Empty-BBox: si OSM retorna 0 polígonos → HTTP 422 con mensaje claro
4. Cache: **bbox normalizado redondeando a 4 decimales** (≈11 m precisión).
   Test verifica que 2 peticiones con bboxes que difieren <0.0001° hit cache (Gemini gap a)
5. Cobertura del endpoint ≥85%

**Dependencias:** ninguna (OSM ya tiene wrapper)

---

## Sprint 2B — Política retención XMLs LFPDPPP (1.5 h) [P0.7]

**Objetivo:** demostrar técnicamente que los XMLs no tocan disco/DB y
documentar la política como compliance LFPDPPP.

**Archivos a tocar:**
- `tests/integration/test_privacy_retention.py` — NUEVO. Test que parchea
  `pathlib.Path.write_*`, `open` con modo `w`, etc. para verificar que
  durante un POST a `/ingest/cfe-xml` no se escribe nada a disco
- `src/solarscan_mx/ingestion/privacy.py` — agregar constante
  `RETENTION_POLICY_TEXT` y exponerla en aviso
- `src/solarscan_mx/ingestion/cfdi_parser.py` — comentario top-of-file que
  garantice no I/O

**Criterio de aceptación:**
1. Test verifica zero escrituras a disco durante request multi-XML (parchea
   `builtins.open` con modo `w`/`a`/`x` y `Path.write_*`)
2. **Endpoint `/legal/aviso-privacidad`** devuelve `text` que contiene la
   subcadena exacta `"XMLs en memoria"` (Gemini criterio medible)
3. `redact_pii` cubre RFC + se documenta que NOMBRE no se redacta porque está
   listado en finalidades primarias del aviso

**Dependencias:** P0.1 ✓

---

## Sprint 3A — Disclaimer UI motor PV (1 h) [P0.6] ✅ CERRADO 2026-05-15

**Objetivo:** comunicar al usuario la incertidumbre del motor PV mientras
P0.3 (revisión experto) sigue BLOCKER.

**Archivos a tocar:**
- `web/src/components/EstimateDisclaimer.tsx` — NUEVO componente
- `web/src/app/page.tsx` o donde se rendericen resultados — incluirlo
- `web/__tests__/EstimateDisclaimer.test.tsx` — NUEVO si hay infra de tests
  React, si no skip

**Criterio de aceptación:**
1. Componente muestra texto preciso del sesgo (+13–33%)
2. Visible en vista de resultados, formato sutil (no asustar UX)
3. Build Next.js verde

**Dependencias:** P0.4 ✓ (resultados existen)

---

## Sprint 3B — Formulario manual sin XML — SUBDIVIDIDO [P0.8]

(Gemini gap c: 2h backend+UI propenso a errores → split en 3B.1 y 3B.2)

### Sprint 3B.1 — Backend `/ingest/cfe-manual` (1 h) ✅ CERRADO 2026-05-15

**Objetivo:** dar salida a usuarios que no tienen XML CFE ni saben dónde
descargarlo — capturan los datos a mano.

**Archivos a tocar:**
- `src/solarscan_mx/api/main.py` — endpoint `POST /ingest/cfe-manual`
- `src/solarscan_mx/api/schemas.py` — `ManualIngestRequest`
- `tests/integration/test_manual_ingest.py` — NUEVO

**Criterio de aceptación:**
1. POST acepta `tariff_category` + 1-6 entries `{period_label, kwh}` bimestrales
2. Retorna mismo schema `CFEReceiptExtraction` (con `data_source="html"`)
3. Validación pydantic estricta (kwh ≥0, max 6 períodos)
4. Cobertura test ≥90% del endpoint

**Dependencias:** P0.1 ✓, **Sprint 5A** (lookup municipios) si decidimos
inferir tarifa desde municipio cuando no la pasen

### Sprint 3B.2 — Frontend tabs XML/Manual (1 h) ✅ CERRADO 2026-05-15

**Archivos a tocar:**
- `web/src/components/ManualIngestForm.tsx` — NUEVO
- `web/src/components/ReceiptUploader.tsx` — wrapper con tabs
- `web/src/lib/api.ts` — `postCfeManual()`

**Criterio de aceptación:**
1. Tabs "Subir XML" / "Capturar manualmente" en el wrapper
2. Form manual con select tariff + 6 inputs kWh + botón submit
3. Build Next.js verde, First Load <180 kB

**Dependencias:** Sprint 3B.1

---

## Sprint 4 — Playwright E2E (2.5 h) [P0.2] ✅ CERRADO 2026-05-15

**Objetivo:** verificación live de la demo desde browser, no solo tests
unitarios.

**Archivos a tocar:**
- `web/package.json` — `npm install --save-dev @playwright/test`
- `web/playwright.config.ts` — NUEVO
- `web/e2e/full-flow.spec.ts` — NUEVO. Recorre: home → bbox → upload XMLs → resultados
- `web/.gitignore` — `test-results/`, `playwright-report/`

**Criterio de aceptación:**
1. `npx playwright install chromium` corre sin error
2. `npm run e2e` ejecuta el spec completo
3. Screenshots por paso guardados en `test-results/`
4. Test pasa sin secrets ni APIs externas (mock backend si necesario)

**Dependencias:** P0.4 ✓, P0.8 ✓ (rutas que el test ejercita)

---

## Sprint 5A — Mapeo municipios 5 estados piloto (2 h) [P1.1] ✅ CERRADO 2026-05-15 (v2 REWRITE)

**v1 (mañana)**: extrapolaciones detectadas → revertido. v2 carga divisiones
tarifarias del A/064/2018 verificadas textualmente contra el PDF.

**Objetivo:** fallback de `tariff_category` para usuarios sin XML, con
heurística temperatura para el resto.

**Archivos a tocar:**
- `data/cfe_zona_tarifaria_municipios_v1.csv` — NUEVO. CDMX, Edomex, Yuc,
  Sonora, NL con sus municipios y categoría
- `src/solarscan_mx/economics/municipio_lookup.py` — NUEVO. Carga CSV +
  heurística temperatura
- `tests/unit/test_municipio_lookup.py` — NUEVO

**Criterio de aceptación:**
1. CSV cubre los 5 estados piloto
2. `lookup(municipio, estado) → TariffCategory | None`
3. Heurística temperatura: **test específico** que `lookup("Hermosillo","Sonora")=="1F"`
   (basado en regla "verano media >33°C → 1F"). Otro: CDMX → "1" (templado) (Gemini criterio b)
4. Tests con 10 municipios conocidos cubriendo los 5 estados

**Dependencias:** ninguna

---

## Sprint 5B — HANDOFFs por área (1 h) [P2.4] ✅ CERRADO 2026-05-15

**Objetivo:** Protocol v5 incumplido — crear HANDOFFs por área para que
sesiones futuras sepan capacidades.

**Archivos a tocar:**
- `.context/HANDOFF-frontend.md`, `HANDOFF-backend.md`, `HANDOFF-pv.md`,
  `HANDOFF-economics.md` — todos ≤100 líneas

**Criterio de aceptación:**
1. 4 archivos creados (HANDOFF-ingesta.md ya existe)
2. Cada uno: capacidades, decisiones, NO disponible, tests, próximos pasos

**Dependencias:** ninguna

---

## Sprint 6 — Cobertura `api/main.py` ≥90% (1.5 h) [P1.5]

**Objetivo:** cubrir rutas de error y `/detect` que hoy quedan en 88%.

**Archivos a tocar:**
- `tests/integration/test_api_main.py` — NUEVO o ampliar existente

**Criterio de aceptación:**
1. `pytest --cov=solarscan_mx.api.main` reporta ≥90%
2. Líneas de error path cubiertas (HTTP 422, 502, 503)

**Dependencias:** P0.4 ✓

---

## Sprint 7 — Lighthouse + time-to-result p95 (1.5 h) [P1.4] ✅ CERRADO 2026-05-15

**Objetivo:** métricas externas de UX prometidas al BID.

**Archivos a tocar:**
- `bench/measure_estimate.py` — NUEVO. 10 muestras a `/estimate` con bbox
  reales, reporta p95
- `docs/lighthouse-2026-05.html` — NUEVO. Reporte Lighthouse contra build
  local

**Criterio de aceptación:**
1. Reporte Lighthouse ≥85 perf, ≥95 a11y guardado
2. p95 latencia `/estimate` < 10 s reportado
3. Resultados en HANDOFF-frontend.md

**Dependencias:** P0.2 ✓ (demo live)

---

## Sprint 8 — Audit-full ≥80 (1.5 h) [P1.3] ✅ CERRADO 2026-05-15 (score 92/100)

**Objetivo:** cierre formal del MVP defendible. ÚLTIMO sprint.

**Archivos a tocar:**
- `.context/AUDIT-FULL-2026-05-XX.md` — generado por `/audit-full`

**Criterio de aceptación:**
1. `/audit-full` corre y genera reporte
2. Score global ≥80
3. Si <80, listar lo que se necesita y crear sprints adicionales

**Dependencias:** todos los P0+P1 cerrados

---

## Bloqueos humanos (no autoejecutables)

- **P0.3** Revisión motor PV por experto externo — Marx debe conseguir experto
- **P1.2** Anotación manual ≥30 polígonos Nicolás Romero — Marx anota
- **P2.3** Validación predicciones vs C1/C2/C3 — depende de P0.3

---

## Ruta crítica recomendada (autoejecutable, post-Gemini)

```
BLOQUE A (paralelizable):
  Sprint 2A (3h) /detect      ||      Sprint 2B (1.5h) retención
                                       (Gemini: independientes, ok paralelo)

BLOQUE B (5A antes de 3B — Gemini reorden):
  Sprint 5A (2h) lookup municipios
        ↓
  Sprint 3B.1 (1h) backend manual
        ↓
  Sprint 3B.2 (1h) frontend tabs
        ↓
  Sprint 3A (1h) disclaimer

BLOQUE C:
  Sprint 4 (2.5h) Playwright E2E (con backend real localhost + mocks de
    PVGIS/Overpass dentro del backend, NO mock del backend completo —
    Gemini punto a)

BLOQUE D (housekeeping paralelizable):
  Sprint 5B (1h) HANDOFFs    ||    Sprint 6 (1.5h) cov api/main.py

BLOQUE E (cierre):
  Sprint 7 (1.5h) Lighthouse + p95
        ↓
  Sprint 8 (1.5h) audit-full

TOTAL Claude: ~17 h | Bloqueos humanos en paralelo (P0.3, P1.2)
```
