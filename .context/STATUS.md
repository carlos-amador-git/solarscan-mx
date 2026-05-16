# STATUS — solarscan-mx
**Última actualización:** 2026-05-15 (post Pendientes Técnicos C1-C7) | **Fase:** producción-ready · 8 sprints + 4 deudas + 6 estratégicos + 7 técnicos

## Resumen
MVP cubre brechas críticas vs Solfium/OPS/EnergySage. Branch
`sprint-implement-2026-05-15` con 20 commits encadenados sobre baseline.
Auditoría 94/100 mantenida tras añadir 6 capacidades nuevas.

## Done — Pendientes Técnicos 2026-05-15 (7 sprints C1-C7)

- **C1** — env vars centralizadas en `web/src/lib/constants.ts` + `.env.example`
  raíz/web documentados. Sin placeholders en código.
- **C2** — rate limiting (slowapi 0.1.9) con limits por endpoint y env var
  overrides. Kill switch para dev/tests vía `SOLARSCAN_RATE_LIMIT_DISABLED=1`.
- **C3** — CORS configurable via `SOLARSCAN_ALLOWED_ORIGINS` (default localhost).
- **C4** — marker Leaflet self-hosted en `web/public/leaflet/` (3 PNGs).
  Eliminada dependencia CDN unpkg.
- **C5** — 3 specs E2E nuevos: LocationMap click-to-bbox + LeadForm con/sin
  consent. Total 6/6 verdes.
- **C6** — GitHub Actions CI con 3 jobs: python (lint+tests+cov), web-build
  (bundle ≤180 kB), lighthouse (mobile gate perf≥95 a11y=100).
- **C7** — docker-compose validado con env vars + healthchecks + smoke test
  script `scripts/docker_smoke_test.sh`.

## Done — Plan Estratégico 2026-05-15 (6 sprints A+B)

- **Sprint A1** — outputs paneles + payback + rango inversión MXN en
  /estimate. Fuentes citables (ANES/Asolmex/GIZ/AMIF + benchmarks 2025).
- **Sprint A2** — TrustCard en home con 3 pilares (open source, fuentes
  oficiales, API pública). Iconos lucide-react, a11y semántica completa.
- **Sprint B1** — LocationMap Leaflet click-to-bbox con next/dynamic.
  First Load 164→168 kB (lazy load).
- **Sprint B2** — NPV/IRR con FinancialForm. 4 inputs financieros
  (tasa/inflación/vida/degradación) con defaults Banxico+NREL+DOF.
- **Sprint B3** — Endpoint /lead + LeadForm LFPDPPP compliant. Consent
  obligatorio, sin storage por default, UUIDv4 referencia.
- **Sprint B4** — Página pública /api con docs curl/JS/Python para los
  3 endpoints principales. Link a Swagger /docs + repo + Aviso.

## Done previo (mismo branch)

- 8 sprints /sprint-implement (Sprint 5A v2 - Sprint 8) — audit 92/100
- 4 deudas menores (A/B/C/D) — audit subió a 94/100
- Deuda D cherry-pick de worktree aislada: CSV nacional 32 estados completo

## Métricas (cierre Pendientes Técnicos)
- **405+ tests Python** verdes (257 → 392 → 402 → 405, +148 acumulado)
- **6 specs E2E** verdes (estimador + LocationMap + LeadForm×2 + /api + ingest)
- Cobertura: pricing 100%, financial 100%, lead 100%, limits 100%, municipio 100%
- ruff clean · Next.js build / 167 kB · /api 107 kB
- Lighthouse desktop: 100/100/100/100 · mobile 97/100/100/100
- Rate limiting activo: /estimate 20rpm, /detect 15rpm, /lead 5rpm, /ingest 10rpm
- CORS configurable via env var
- CI workflow gates: bundle ≤180 kB + Lighthouse mobile perf≥95
- p95 /estimate: 40 ms (cache caliente PVGIS TMY)

## Capacidades nuevas vs competencia (ver INVESTIGACION-COMPETENCIA)
- ✅ Número de paneles recomendados (igualamos Solfium/OPS)
- ✅ Payback simple low/high (igualamos Ecologic/Enlight)
- ✅ Rango inversión MXN turnkey (nuevo, con fuentes citables)
- ✅ NPV/IRR + breakeven (superamos competidores MX, sólo EnergySage tenía)
- ✅ Mapa interactivo (igualamos OPS/Sunroof — sin satélite 3D)
- ✅ Form opcional contactar instalador (nuevo, LFPDPPP-puro)
- ✅ API pública documentada (único en MX)
- ✅ TrustCard home (único: comunica honestidad explícita)

## Blockers humanos activos (no Claude)
- **P0.3**: revisión motor PV por experto (sesgo +13–33%). Mientras:
  pvwatts_chain.py + EstimateDisclaimer visible.
- **P1.2**: anotación ground truth ≥30 polígonos Nicolás Romero.

## Deudas técnicas menores residuales
- ~~Marker icon de Leaflet vía CDN unpkg~~ ✅ CERRADO en Sprint C4 (self-hosted).
- ~~/api usa placeholder~~ ✅ CERRADO en Sprint C1 (env var con default sensato).
- BLOCKER 5 — tarifas MXN/kWh mensuales CFE (scraping/DOF) sigue pendiente
  de decisión arquitectónica del CEO.

## Próximos pasos
- Cross-audit Gemini del diff completo Plan Estratégico.
- Lighthouse mobile sobre /api page (verificar a11y 100 se mantiene).
- Marx asigna experto PV (cierra P0.3).
- Merge `sprint-implement-2026-05-15` a `main` cuando se valide demo.

## Archivos antiguos
Snapshots de fases F0-F8 y sprints anteriores en `.context/archive/`.
