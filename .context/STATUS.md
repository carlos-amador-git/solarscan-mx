# STATUS — solarscan-mx
**Última actualización:** 2026-05-15 | **Fase:** /sprint-implement 8/8 cerrado · audit-full 92/100

## Resumen
MVP corre end-to-end: UI Next.js → FastAPI → pvlib + PVGIS. Stack 100% local
(parser XML CFDI con `xml.etree`, OSMnx, PVGIS TMY). Cero APIs de pago.
Branch `sprint-implement-2026-05-15` con 9 commits encadenados sobre baseline.

## Done — /sprint-implement 2026-05-15 (8 sprints)

- **Paso 0** — baseline check + git init + branch + .gitignore ampliado.
- **Sprint 5A v2 (P1.1)** — REWRITE: CSV oficial municipio → división
  tarifaria del Acuerdo CRE A/064/2018 (230 filas verificadas textualmente
  contra Tablas 25, 31, 33, 36, 38-40 del PDF). Borrado CSV extrapolado
  previo. Enum `TariffDivision` + `lookup_divisions()` + `infer_by_temperature()`.
  Script `scripts/extract_a064_divisions.py` reproduce. 62 tests.
- **Sprint 3B.1 (P0.8 backend)** — `/ingest/cfe-manual` para usuarios sin
  XML, devuelve `CFEReceiptExtraction` con `data_source='html'`. 15 tests.
- **Sprint 3B.2 (P0.8 frontend)** — refactor a 4 componentes (XmlIngestForm,
  ManualIngestForm, ExtractionReview, ReceiptUploader wrapper con tabs).
- **Sprint 3A (P0.6)** — `EstimateDisclaimer.tsx` colapsable amber-50
  con "+13% a +33%" en header, integrado en EstimatorForm resultados.
- **Sprint 5B (P2.4)** — 4 HANDOFFs (frontend, backend, pv, economics)
  ≤100 líneas. Estructura: capacidades, decisiones, NO disponible, tests.
- **Sprint 4 (P0.2)** — Playwright E2E con APIs reales (PVGIS+Overpass,
  sin mocks). 2 specs verdes en ~10s. `npm run e2e`.
- **Sprint 7 (P1.4)** — `bench/measure_estimate.py` reporta p95 = **40 ms**
  (cache TMY caliente, target <10s cumplido 250×). Lighthouse desktop:
  **perf 98, a11y 100, best-practices 100, SEO 100**.
- **Sprint 8 (P1.3)** — audit-full estructurado: **92/100** (target ≥80).
  Reporte en `.context/AUDIT-FULL-2026-05-15.md`.

## Métricas (cierre del día)
- **257 tests Python** verdes (180 → 257, +77 hoy) + **2 specs E2E** verdes
- Cobertura: `municipio_lookup.py` 100%, `api/main.py` 91%, global 95%+
- ruff clean · Next.js build 164 kB First Load
- Lighthouse desktop: perf 98, a11y 100, BP 100, SEO 100
- p95 /estimate: 40 ms (cache caliente PVGIS TMY)

## Blockers humanos activos (no Claude)
- **P0.3**: revisión motor PV por experto (sesgo +13–33% pvlib vs PVGIS
  server-side). Mientras: pvwatts_chain.py + EstimateDisclaimer visible.
- **P1.2**: anotación ground truth ≥30 polígonos Nicolás Romero.
- **Mapeo 1A–1F por municipio**: requiere Acuerdo CRE A/058/2018 u otra
  fuente oficial; mientras, `infer_by_temperature()` cubre la regla CFE.

## Deudas técnicas menores
- Warning `centroid` en CRS geográfico (detect.py:45) — reproyectar a EPSG:6372.
- `pvgis_server.py` 0% cov — decidir uso o borrar (P2.1).
- Lighthouse mobile preset no ejecutado.
- CSV cubre 5 estados; los 12 restantes del A/064 pendientes (P3.5).

## Próximos pasos
- Marx asigna experto PV (cierra P0.3) y anota ground truth (cierra P1.2).
- Buscar A/058/2018 para completar mapeo 1A–1F por municipio.
- Merge `sprint-implement-2026-05-15` a `main` cuando se valide el demo.

## Archivos antiguos
Snapshots de fases F0-F8 y sprints anteriores en `.context/archive/`.
