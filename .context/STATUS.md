# STATUS — solarscan-mx
**Última actualización:** 2026-05-15 (post Plan Estratégico) | **Fase:** Sprints A+B competitive-parity ejecutados · 8 sprints + 4 deudas + 6 sprints estratégicos

## Resumen
MVP cubre brechas críticas vs Solfium/OPS/EnergySage. Branch
`sprint-implement-2026-05-15` con 20 commits encadenados sobre baseline.
Auditoría 94/100 mantenida tras añadir 6 capacidades nuevas.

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

## Métricas (cierre del día Plan Estratégico)
- **402+ tests Python** verdes (257 → 392 → 402, +145 acumulado)
- **3 specs E2E** verdes (estimador + /api docs + manual ingest)
- Cobertura: pricing.py 100%, financial.py 100%, lead.py 100%, municipio 100%
- ruff clean · Next.js build /  168 kB · /api 107 kB
- Lighthouse desktop: perf 98, a11y 100, BP 100, SEO 100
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
- Marker icon de Leaflet vía CDN unpkg (24 KB) — aceptable.
- /api usa placeholder `https://api.solarscan-mx.org` — sustituir por
  env var al desplegar producción.

## Próximos pasos
- Cross-audit Gemini del diff completo Plan Estratégico.
- Lighthouse mobile sobre /api page (verificar a11y 100 se mantiene).
- Marx asigna experto PV (cierra P0.3).
- Merge `sprint-implement-2026-05-15` a `main` cuando se valide demo.

## Archivos antiguos
Snapshots de fases F0-F8 y sprints anteriores en `.context/archive/`.
