# STATUS — solarscan-mx
**Última actualización:** 2026-05-17 (cierre Sprint K) | **Fase:** UX conversacional + persistencia + voz; listo para validación visual y deploy
**Audit full previo:** `.context/AUDIT-FULL-2026-05-16.md` · score 79/100
**Plan vivo:** `.context/PLAN-current.md` (Sprints I-J-K)

## Resumen Sprints I-J-K — UX Conversacional + Persistencia + Comparativa (2026-05-17)
Triple bloque sobre `main` (commits I3, I4, I5, I6, J + K aún por commitear),
motivado por análisis de cross-polinización con agrorentable-geosuite y
revisión Gemini.

- **Sprint I1-I6** — UX conversacional: micro-copy (preguntas en lugar de
  campos), `ProgressPill.tsx` (3 dots + label aria-live), `validation.ts`
  hard gating (bbox MX, rangos kWp/tilt/azimuth/area/kWh, severity error|warning,
  22 tests), `RisksAndTips.tsx` + `insights.ts` heurísticas (low_yield <1400,
  high_payback >10, DAC, roof_has_room, excellent_yield, high_irr; 8 tests),
  `CFEReceiptFAB.tsx` floating sobre el mapa (lazy), `persistence.ts` autosave
  debounced 500ms con schema unificado SavedCalculation (10 tests).
- **Sprint J** — `ScenarioSimulator.tsx`: sliders capacity (±50%) + inflación
  CFE (0-12%), debounced refetch 400ms con AbortController, badges delta vs
  original (annual_kwh + payback), gauge cualitativo, botón Restablecer.
  Lazy-loaded (ssr:false) bajo el tab Financiera.
- **Sprint K1** — Botón "💾 Guardar este cálculo" en result card → `saveCalculation`;
  página `/mis-calculos` lista cards (Grid 1/2/3 col), abrir vía
  `?restore=<id>`, renombrar (window.prompt), eliminar (window.confirm),
  selector 2-3 → `/comparar`. SiteNav extendido con `mis-calculos`.
- **Sprint K2** — `/comparar`: tabla lado a lado de 2-3 SavedCalculation con
  winner highlight (Trophy icon emerald cuando diferencia >0.5%). 17 filas
  (capacity, tilt, azimuth, kWh anual, rendimiento, payback bajo/alto, NPV,
  IRR, etc). Direcciones higher/lower según métrica.
- **Sprint K3** — Voz MVP sin LLM: `voiceExtract.ts` regex ES/EN para kWh
  anual/mensual/bimestral, MXN→kWh (heurística 0.5/4.5 según DAC), área m²
  → kWp, tarifa CFE. `VoiceCapture.tsx` Dialog con Web Speech API (Chrome/Edge);
  pushea CFEReceiptExtraction al MapShell. 10 tests sobre el extractor.

## Métricas finales (cierre Sprint K, pre-commit)
- **502 Python tests verdes** (sin cambio).
- **113 Vitest verdes** (era 63 cierre H; +50 = validation 22, insights 8,
  persistence 10, voiceExtract 10).
- **Bundle home: 126 kB / 190 kB budget** (+3 kB vs H por VoiceCapture inline;
  /mis-calculos 143 kB, /comparar 137 kB — ambas dynamic, no impactan home).
- ruff 0 errors, eslint 0 errors (solo warning OFFLINE_URL en sw.js).

## Decisiones técnicas Sprints I-J-K
- Schema unificado autosave + saved calcs desde día 1: `SavedCalculation` con
  `id='draft_session'` para autosave, UUIDs para guardados. Evita futura
  migración (Gemini cross-audit warning).
- Reorden Sprint I (Gemini): I1→I2→I3→I5→I6→I4. Autosave LAST para no
  persistir estado corrupto antes de validación dura.
- Sin LLM en K3: regex ES/EN sobre transcripción nativa Web Speech API.
  Suficiente para MVP; documentado en HANDOFF-frontend.md futura iteración
  con backend serverless si se necesita más precisión.
- `/mis-calculos` y `/comparar` son client components `force-dynamic` porque
  localStorage no existe en SSR. SiteNav arriba es server-safe.
- Winner highlight en /comparar usa tie threshold 0.5% — evita "ganador"
  cuando dos cálculos son materialmente iguales.

## Sprints H y anteriores (en main, ya merged)
- **H1-H7** Map-First (commit a4f3a... 2026-05-17): MapFirstShell 100vw/vh,
  fly-to cinematográfico, brújula 140px, wizard progressive disclosure,
  tabs Física/Financiera, RollingNumber, --primary solar amber, INEGI
  162 centroides + alias populares, validación multi-ciudad.
- **G1-G6** UX Overhaul (e7f2902): Esri satelital, LocationSearch, a11y=100.
- **F1-F5**: bloqueantes PVGIS cerrados, CVEs Next.js 15.5.18, /evaluacion.

## Next steps
- Commit Sprint K (1 commit con K1+K2+K3) + push para CI verde.
- Validación visual con Playwright cuando MCP esté disponible: golden path
  Guardar → Mis cálculos → Comparar 2 → Comparar 3 → Voz dictado.
- Cross-audit interno cierre I+J+K con Gemini (revisión final).
- Actualizar DECISIONS.md con K3 voice MVP regex vs LLM trade-off.
- Considerar deploy a Vercel + HF Spaces tras cross-audit.
