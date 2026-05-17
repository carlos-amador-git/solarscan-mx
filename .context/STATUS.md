# STATUS — solarscan-mx
**Última actualización:** 2026-05-17 (post Sprint G6) | **Fase:** UX overhaul completo, branch sprint-g listo para merge
**Audit full:** `.context/AUDIT-FULL-2026-05-16.md` · score 79/100 · 2 bloqueantes P0 ya cerrados (F1)
**Plan vivo:** `.context/PLAN-current.md` (Sprint G UX Overhaul)

## Resumen Sprint G — UX Overhaul (2026-05-17)
6 sprints en branch `sprint-g-ux-overhaul-2026-05-17`, motivados por
diagnóstico Gemini + observaciones CEO (mapa sin contexto, jerga técnica,
fricción de "Usar mi recibo" escondido):

- **G1** — Mapa satelital Esri + zoom cap minZoom=5 maxZoom=19 + maxBounds
  bbox MX + scrollWheelZoom on + ScaleControl km. 5 tests.
- **G2** — Búsqueda de localidad: backend con CSV INEGI embebido
  (`data/inegi_municipios_2024.csv`, 32 estados + 2078 municipios, 58 con
  centroide municipal), 3 endpoints `/v1/geo/{states,municipalities,search}`,
  frontend `LocationSearch` con autocomplete debounced + dropdown a11y.
  Elimina presets hardcoded. 21 pytest + 4 Vitest.
- **G3** — Dibujo de área de techo (lazy-loaded leaflet-draw ~35 kB) +
  cálculo área via @turf/area + heurística 1 kWp ≈ 6 m² (panel 400Wp +
  separaciones) + botón "Aplicar a Capacidad". 4 Vitest.
- **G4** — `AzimuthCompass` SVG inline (cero deps) + tooltips HelpCircle
  en tilt/azimut/capacidad + botón "Optimizar" (tilt=|lat|-5°, azimuth=180°).
  6 Vitest.
- **G5** — Reorganización en 3 secciones (Ubicación / Sistema / Consumo)
  con headings mono uppercase. CTA primary "Usar mi recibo CFE" up-front
  con descripción. Preview rápido cliente-side "~X kWh/año".
- **G6** — Validación visual proactiva: si lat/lon fuera de bbox MX,
  aria-invalid en inputs + toast amber. CI bundle gate: 184→186 kB.

## Sprints F1-F5 previos (2026-05-16)
- **F1** — bloqueantes #1 (hourly_data zeros → HTTP 501) y #2 (losses_frac)
  cerrados, deploy LIVE.
- **F2** — tenacity.retry + timeout=30s en PVGIS-TMY/hourly/OSM. CVEs HIGH
  Next.js 15.5.15→15.5.18.
- **F3** — `tools/zero_loss_comparison.py`: Gemini blind spot A REFUTADO.
- **F4** — `tools/cfe_tariffs_validation.py`: Gemini blind spot B
  parcialmente confirmado (CFE WAF bloquea scraping).
- **F5** — SiteNav + shadcn Select/Textarea + touch 44px.

## Métricas finales (cierre Sprint G)
- **498 Python tests verdes** (era 477, +21 geo localities/endpoints).
- **63 Vitest verdes** (era 44, +19 LocationMap/Search/AzimuthCompass/solarArea).
- **Bundle home: 186 kB / 190 kB budget** (margen 4 kB).
- Lighthouse mobile: a11y=100, bp=100, seo=100 (post fix Label htmlFor).
- ruff 0 errors, eslint 0 errors.
- CI 5/5 esperado verde (pending último push G6).

## Resumen Sprint F histórico (en branch main, ya merged)
- **F1** — bloqueantes #1 (hourly_data zeros → HTTP 501 hasta instrumentar) y
  #2 (losses_frac dead field) cerrados, deploy LIVE.
- **F2** — resiliencia upstream con tenacity.retry + timeout=30s en PVGIS-TMY,
  PVGIS-hourly y OSM/Overpass. CVEs HIGH Next.js 15.5.15→15.5.18.
- **F3** — `tools/zero_loss_comparison.py`: Gemini blind spot A **REFUTADO**.
  Bias persiste en zero-loss ~idéntico (Δ +1.1-1.4% por pérdidas, no doble
  contabilidad). El gap +13-33% es upstream en irradiancia/T_cell. Va al
  experto PV (P0.3 sigue activo).
- **F4** — `tools/cfe_tariffs_validation.py`: Gemini blind spot B **parcialmente
  confirmado**. app.cfe.mx devuelve 403 a TODO acceso programático (WAF/bot
  challenge). NO podemos detectar drift automáticamente — dataset depende de
  re-scrape manual. Validación interna del JSON actual: 0 errors, 0 warnings,
  frescura OK (20 días desde scrape 2026-04-27). Procedimiento de actualización
  manual documentado. 5 tests nuevos.
- **F5** — UX cosméticos. `SiteNav` compartida con 3 enlaces (Inicio,
  Evaluación, API) + aria-current + LanguageToggle reubicado, presente en
  /, /evaluacion, /api. Shadcn `Textarea` y `Select` primitivos creados;
  4 usos nativos `<textarea>`/`<select>` migrados (LeadForm, ManualIngestForm,
  EstimatorForm, evaluacion/InputColumn). Touch targets: nav links y Select
  con `min-h-11` (44px) en mobile, `md:min-h-9` desktop. 5 tests Vitest nuevos.

CI bundle gate alineado de 180→190 kB tras Sprint C C-i18n (+13 kB).
**Tests: 477 Python + 45 Vitest verdes** (era 477+40 tras F4). Bundle home
184 kB (was 181 kB; +3 kB por SiteNav).

## Done — Sprint E "Expert Evaluation Landing" 2026-05-16

- **E0** — Tijuana Gap Investigation. Probamos 5 modelos de transposición
  difusa + 4 modelos SAPM de temperatura. **Refutamos** la hipótesis
  Gemini que el bias venía de transposición (Perez es el peor de los 5).
  Bias residual con cualquier modelo: CDMX +11-13%, Mérida +12-15%,
  **Tijuana +30-34%**. Es multifactorial — necesita experto.
  Reportes: `.context/TIJUANA-GAP-INVESTIGATION.md` + `.json`.
- **E1** — 3 módulos backend instrumentados: `losses_breakdown.py`
  (cascada 6 steps en orden físico IEC 61724-1:2021), `pr_iec61724.py`
  (PR tradicional + weather-corrected), `uncertainty_bands.py` (P50/P90/P95
  por RSS según IEA PVPS T13-18). 33 tests nuevos.
- **E2** — Endpoint `POST /v1/expert-estimate` (rate limit 10rpm).
  Hash sha256 reproducible, hourly_data opcional, citas explícitas.
  11 tests integración nuevos.
- **E3/E4** — Frontend single-page `/evaluacion` (NO wizard, según
  cross-audit Gemini). 22 inputs editables en vivo (debounce 500ms),
  waterfall SVG nativo (cero deps), comparativa lado-a-lado vs PVGIS,
  P50/P90/P95 bands, downloads JSON + CSV hourly. i18n EN/ES.
- **E5** — `.context/CASO-EVALUACION-EXPERTO.md` con caso pre-seleccionado
  (Nicolás Romero 5kWp) + preguntas específicas al experto.
  `.context/HANDOFF-experto-pv.md` con cómo arrancar + lista de archivos.
  `scripts/expert_case_nicolas_romero.json` para curl directo.

## Done — Sprint C diferido 2026-05-16

- **C-Vitest** (1.5h target / hecho) — Vitest 4.1 + jsdom + @testing-library
  setup en `vitest.config.ts`. Tests unitarios frontend para
  TrustCard, LeadForm path, FinancialForm helpers, postLead/postEstimate
  fetch wrappers, EstimateDisclaimer toggle, constants. 16+ tests iniciales.
- **C-i18n** (4h) — next-intl 4.12 cookie-based (sin URL prefix) EN/ES.
  Componentes migrados a `useTranslations`: TrustCard, EstimatorForm,
  LeadForm, FinancialForm, EstimateDisclaimer, page.tsx layout.
  `LanguageToggle` en header con cookie persistente y default ES.
  Bundle: 167 → 180 kB (+13 kB next-intl, dentro del presupuesto).
- **C-PWA** (3h) — `manifest.webmanifest` + `sw.js` vanilla cache-first
  assets + network-first navegación + sin caché /api/* (LFPDPPP).
  Iconos SVG (any + maskable 80% safe zone). theme-color #059669.
  4 specs Playwright para manifest + iconos + head links + SW.
  `ServiceWorkerRegister` cliente que solo registra en producción.
- **C-Marketplace** (8h) — `QuoteComparison` side-by-side con 3 demo
  rows (etiquetadas "demo data", anonimizadas cotizaciones públicas MX
  2025) + fila "Nuestra estimación" + form para añadir cotización
  propia. Sin storage backend (in-memory React state, igual que
  LeadForm). Visible tras /estimate result. 6 tests Vitest.

## CI fixes asociados al sprint C
- CI fix #5 — bundle regex para rutas dinámicas (`ƒ /` además de `○ /`)
  tras conversión cookie-based locale.
- CI fix #6 — Lighthouse SEO=100: meta description + manifest link +
  icon en `<head>` JSX explícito porque Next.js 15 streamea metadata
  al body en rutas dinámicas y solo hoistea `link[rel="icon"]`.

## Done previo (mismo super-branch)
- 8 sprints /sprint-implement (Sprint 5A v2 - 8) — audit 92/100
- 4 deudas menores (A/B/C/D) — audit subió a 94/100
- 6 sprints Plan Estratégico (A1, A2, B1, B2, B3, B4)
- 7 sprints Pendientes Técnicos (C1-C7: env, rate-limit, CORS, leaflet,
  E2E×3, CI, docker)

## Métricas (cierre Sprint E expert-eval)
- **466+ tests Python** verdes (+44 desde C diferido)
- **40 tests Vitest** verdes (+6 InputColumn)
- **16 specs E2E** verdes (+6 /evaluacion)
- Cobertura: pricing 100%, financial 100%, lead 100%, limits 100%,
  municipio 100%, billing/observed_rate 100%
- ruff clean · Next.js build / 180 kB · /api 107 kB
- Lighthouse desktop: 100/100/100/100 · mobile a11y=100 bp≥95 seo=100
- i18n cookie-based EN/ES, default ES, sin URL prefix
- PWA installable: manifest + SW + iconos + theme-color
- CI workflow 4 jobs: python (matrix 3.11/3.12), web-build (≤190 kB),
  lighthouse mobile, docker compose smoke
- p95 /estimate: ~40 ms (cache caliente PVGIS TMY)

## Capacidades nuevas vs competencia (acumulado)
- ✅ Número de paneles + payback + rango inversión + NPV/IRR
- ✅ Mapa interactivo Leaflet click-to-bbox
- ✅ Form opcional instalador (LFPDPPP-puro)
- ✅ API pública documentada (único en MX)
- ✅ TrustCard explícito (honestidad)
- ✅ EN/ES toggle (único multilenguaje real en estimadores MX)
- ✅ PWA installable home screen (único MX)
- ✅ Marketplace comparativo cotizaciones (nuevo)

## Blockers humanos activos (no Claude)
- **P0.3**: revisión motor PV por experto (sesgo +13–33%). Mientras:
  pvwatts_chain.py + EstimateDisclaimer visible.
- **P1.2**: anotación ground truth ≥30 polígonos Nicolás Romero.

## Próximos pasos
- Merge `sprint-c-diferido-2026-05-16` → `main` con `--no-ff` cuando
  CI verifique 4/4 verde en último push.
- Cross-audit Gemini del diff completo (4 sprints C).
- Marx asigna experto PV (cierra P0.3).

## Archivos antiguos
Snapshots de fases F0-F8 y sprints anteriores en `.context/archive/`.
