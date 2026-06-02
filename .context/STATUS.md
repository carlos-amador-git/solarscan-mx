# STATUS — solarscan-mx
**Última actualización:** 2026-06-01 (UX fixes + panel lateral + Coolify-ready) | **Fase:** LIVE; deploy a Coolify en preparación (Carlos)
**Audit full vigente:** `.context/AUDIT-FULL-2026-05-23.md` · score **92/100 (GO)** (vs 79/100 del 2026-05-16)
**Plan vivo:** `.context/PLAN-current.md`
**Deploy:** `.context/DEPLOY.md` · **Readiness Coolify:** `.context/DEPLOY-READINESS.md` · **Handoff:** `.context/HANDOFF-deploy.md`

## Estado en una línea
Producción LIVE (Vercel + HF). Sesión 2026-06-01: búsqueda localidades como agro + cancelar dibujo + zoom + panel lateral deslizable + Coolify-ready. main = `abc29bb`.

## Sesión 2026-06-01 (commits en main)
- `bf97c9d` fix geo: search estados+municipios+296k localidades con scoring de agro (índice precomputado, 14s→<1s) + cancelar dibujo limpia + zoom maxZoom 21.
- `1ade076` feat: panel lateral deslizable/reubicable (clon de agro GeoMapPage — cambia de lado según dónde clicas el techo + toggle chevron). Verificado en browser.
- `abc29bb` fix deploy: Coolify-ready (data/ en imagen, fiona>=1.10 wheels, web build args). Verificado con docker build+run. Ver `HANDOFF-deploy.md`.
- ⚠️ Lo de esta sesión (UX fixes + panel) está en main+local PERO **falta validación del CEO en browser** antes de redesplegar a prod Vercel/HF. Coolify lo tomará de GH directo.

## Rediseño UX/UI map-first (2026-05-31, PR #1)
Review por sección con `/gemini` (`.context/ux-audit-2026-05-31/`) + peer review del PR (Gemini detectó y se corrigió un CORS suffix-injection). Caveats #1–#6 cerrados:
- **Home:** `BaseLayerSelector` flotante 4 basemaps (ref. agrorentable), scrim, columna única, controles flotantes. `EstimatorForm` 1-col en panel.
- **/evaluacion** scorecards · **/comparar** empty state + a11y · **/mis-calculos** micro-interacciones · **/api** CopyButton.
- **Backend:** CORS `allow_origin_regex` (anclado `^...$`) para previews Vercel.
- Tests: pytest 512 (+4 CORS) · vitest 193 · tsc/eslint limpios.

## Ubicación: estados + municipios + localidades (2026-06-01, DESPLEGADO A PROD)
- **Geolocalización** ("Usar mi ubicación", hook portado de agrorentable) + **zoom-al-techo** (z19 en puntos precisos).
- **296,112 localidades INEGI** (datos portados de agrorentable-geosuite) → `data/localidades_inegi_2024.csv` (vía Git LFS en el HF Space) + `scripts/build_localidades_2024.py`. `geo/localities.py` search ahora cubre estados+municipios+localidades.
- **fix crash:** `validateLatLon` faltaba en `web/lib/validation.ts` → la home crasheaba (lo cachó el CEO en browser; el "tsc OK" del sandbox fue salida corrupta). Ver `[[feedback_verificar_en_browser_no_tsc_sandbox]]`.
- Commits main: `7b9b909` (localidades) `dcf498b` (fix). HF Space `f76bc1f`. Frontend prod aliased.
- **Verificado en PROD real (2026-06-01):** `solarscan-mx.vercel.app` buscar "Tepoztlán" → localidades reales → coords 18.986,-99.101, 0 errores. HF `/v1/geo/search` hasLocality=true.

## Producción (LIVE — actualizada 2026-06-01)
- Frontend: https://solarscan-mx.vercel.app — rediseño map-first + geoloc + localidades. 5/5 rutas 200, 0 errores consola.
- Backend: https://Marxito-solarscan-mx-api.hf.space (`f76bc1f`) — health + estimate + geo/search con localidades.
- `pv.monthly_kwh` validado live: CDMX 5 kWp → 12 valores reales (max marzo 805, min sep 488 kWh)
- API corre **dos motores**: `pvwatts_chain` (instrumented, primario) + `pvgis_server` (comparación). Ver blocker PV abajo.
- **Sin pendientes técnicos abiertos.** El test E2E `missingIds` (flaky histórico) quedó RESUELTO 2026-06-01 (`d7e6111`): la causa era `getByRole("link")` sobre un CTA con `role="button"`, no timing. Suite E2E 20/20 verde.

## Últimos sprints en main (orden cronológico)
1. **Sprint L** (`28741d0`+`a08a4c6`+`1021c7f`+`bc56b35`) — cross-audit Gemini I+J+K, fix P0/P1, `pv.monthly_kwh` real (PVGIS hourly→monthly), deploy Vercel + HF Spaces.
2. **Sprint M** (`31e3f9f`, 2026-05-21) — **cierre backlog cross-audit**:
   - **M1 / P1.4** ✅ Banner `role=status aria-live=polite` en `/comparar` para IDs inválidos (FIFO/borrados/inventados) + plural ICU + test Playwright.
   - **M2 / P1.2** ✅ 3 Dialogs shadcn reemplazan `window.prompt/confirm` (rename/delete/clearAll) — funciona en PWA + WebView Android.
   - **M3 / P2.1** ✅ Storage v2 en `persistence.ts`: `activeDraft` (TTL 7d) separado de `savedCalculations` (UUIDs, TTL 30d LFPDPPP). Migración silenciosa v1→v2 idempotente.
3. **Sprint N** (`2089965`) — refinamiento diseño B2C: nav minimalista (`SiteNav`), `SiteFooter` nuevo, E2E (`full-flow.spec.ts`) y `SiteNav.test.tsx` actualizados.

## Métricas (re-verificadas en local 2026-05-31)
- **508 pytest** verdes (`.venv/bin/pytest`, exit 0) — +6 vs los 502 reportados en Sprint M.
- **188 Vitest** verdes / 19 archivos (`npm run test`, exit 0).
- **tsc --noEmit** limpio, eslint 0 errors (último reporte Sprint M; no re-medido hoy).
- **20/20 Playwright** verdes (45.7s) — re-verificado 2026-05-31 en puertos
  alternos 3055/8055 (`playwright.alt.config.ts`, ya borrado).
  Nota diagnóstica: el primer intento dio 20 failed por **artefacto de entorno**, no
  regresión — los puertos canónicos 3000/8000 estaban ocupados por Docker de otro
  proyecto (`vecino-web`/`vecino-api`) y, al mover a 3055, el backend bloqueaba por
  CORS (allowlist solo `:3000`). Resuelto vía `SOLARSCAN_ALLOWED_ORIGINS=...:3055`.
  `/v1/expert-estimate` confirmado live: CDMX → 7,936 kWh/año en ~2.7s.

## Auditorías documentadas
- `AUDIT-FULL-2026-05-23.md` — **92/100 GO** (vigente). +13 pts vs `AUDIT-FULL-2026-05-16` (79/100).
- `CROSS-AUDIT-I-J-K-2026-05-19.md` — Gemini original (NO-GO → 3 P0).
- `CROSS-AUDIT-L2.5-RE-VERDICT-2026-05-20.md` — re-audit GO-CON-CONDICIONES → GO post L2.5.1.

## Backlog explícito post-L — ✅ CERRADO (Sprint M)
P1.2, P1.4 y P2.1 cerrados por M2/M1/M3 respectivamente. **No queda deuda de ese backlog.**

## Next steps (sin sprint activo — define el CEO)
Pendientes REALES verificados contra código (2026-05-31):
1. **Homologar `monthly_kwh` en `pvgis_server.py`** — hoy solo `pvwatts_chain` lo devuelve; bloquea comparativas mensuales entre motores. (Recomendación #1 del audit 92/100, confirmada pendiente por grep.)
2. **Cerrar/reescribir el blocker PV** (ver BLOCKERS.md) — el doc es del 2026-04-27 y el bias de Tijuana ya se refutó empíricamente.
3. Recomendaciones audit #2 (Service Worker offline read-only) y #3 (analytics ético sin cookies, p.ej. Plausible).
4. Re-correr suites tras Sprint N y considerar audit full v3.

## Sprints previos en main
F (PVGIS bloqueantes), G (UX overhaul), H (Map-First), I (UX conversacional + autosave), J (Scenario Simulator), K (Save & Compare + Voice MVP), L, M, N. Detalle histórico en `.context/archive/`.
