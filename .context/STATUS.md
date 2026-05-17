# STATUS — solarscan-mx
**Última actualización:** 2026-05-17 (cierre Sprint H) | **Fase:** Map-First UX completo, branch sprint-h listo para merge
**Audit full previo:** `.context/AUDIT-FULL-2026-05-16.md` · score 79/100
**Plan vivo:** `.context/PLAN-current.md` (Sprint H Map-First)

## Resumen Sprint H — Map-First (2026-05-17)
7 sprints en branch `sprint-h-map-first-2026-05-17`, motivados por
2º diagnóstico Gemini ("la app es un form con un mapa, debería ser
un mapa con un form") + observación CEO ("no veo el mapa, ni techo,
ni features acordadas, hay que validar más estados"):

- **H1** — `MapFirstShell.tsx` + `MapShellContext.tsx`. Mapa Esri 100vw/
  100vh fixed background, panel form izquierdo (440px) en glass card
  con backdrop-blur, panel resultado derecho. SiteNav sticky transparente
  sobre el mapa.
- **H2** — Fly-to cinematográfico via `registerFlyTo` hook +
  `LocationSearch.onSelect → map.flyTo(lat,lon,17|13)`. Nuevo
  `MapAzimuthOverlay.tsx`: brújula grande 140px sobre satelital que
  rota con `azimuth` del contexto (ssr:false para evitar React #418).
- **H3** — Progressive disclosure wizard. `locationTouched` y
  `systemTouched` state; steps 2 y 3 quedan visibles pero gated
  (opacity-40 + pointer-events-none + aria-disabled) con hint
  "↑ ubica tu casa primero" hasta interacción previa.
- **H4** — Tabs Física | Financiera en result panel (role=tablist).
  `MonthlySparkline.tsx` (SVG inline, perfil PVGIS típico MX),
  `RollingNumber.tsx` (requestAnimationFrame ease-out 700ms, respeta
  prefers-reduced-motion). Backend retorna aún solo annual_kwh — la
  distribución mensual va etiquetada "Distribución estimada".
- **H5** — `--primary` cambia de oklch(0.205 0 0) (negro) a
  oklch(0.764 0.158 70.65) (amber-500). Todos los buttons default
  ahora solar amber. Result annual_kwh: text-6xl bold amber-600.
  Quick preview "~X kWh/año": amber-700 con backplate amber-50/60.
  Contraste WCAG AA 4.74:1 verificado.
- **H6** — INEGI MUNI_CENTROIDS 58→162 entradas (CDMX, EDOMEX,
  Chihuahua, Sonora, Durango, GTO, Veracruz, Tamaulipas, NL,
  Coahuila, Jalisco). `POPULAR_ALIASES`: cancun→Benito Juárez QR,
  obregon→Cajeme, ciudad juarez→Juárez Chih, los mochis→Ahome,
  villahermosa→Centro, etc. `_centroid_priority()` ranking:
  municipal < state < state_fallback.
- **H7** — Validación multi-ciudad Playwright (Cancún, Mérida,
  Tijuana, Obregón vía alias), mobile responsive, 0 errores consola
  en todos los flujos. Estimación end-to-end Tijuana 8,281 kWh/año
  funcional con result panel completo. Pendiente: merge --no-ff
  a main + push CI.

## Métricas finales (cierre Sprint H)
- **502 Python tests verdes** (era 498, +4 geo localities aliases).
- **63 Vitest verdes** (sin cambio en tests; sí en componentes).
- **Bundle home: 123 kB / 190 kB budget** (margen 67 kB — bajó porque
  EstimatorForm es dynamic ssr:false desde el fix #418).
- ruff 0 errors, eslint 0 errors (solo warning OFFLINE_URL en sw.js).

## Decisiones técnicas Sprint H
- `useMapShell()` estricto + `useOptionalMapShell()` no estricto para
  permitir que EstimatorForm funcione dentro y fuera del provider.
- `MapAzimuthOverlay` y `EstimatorForm` ambos dynamic ssr:false para
  cortar de raíz hydration mismatch en componentes que leen del
  contexto (que no existe en SSR de los islands).
- Sparkline H4 usa perfil sintético, etiquetado como tal — backend
  monthly_kwh queda como TODO H+1 (cambio coordinado pv_calculation/
  pvgis_server.py + api/main.py + tests + frontend types).

## Sprints F1-F5 + G previos (en branch main, ya merged)
- **G1-G6** UX Overhaul (Sprint G, mergeado e7f2902 2026-05-17 pre-H):
  Esri satelital, búsqueda INEGI con LocationSearch + AzimuthCompass +
  3 secciones, validación visual MX bbox, Lighthouse a11y=100.
- **F1-F5** previos: bloqueantes PVGIS cerrados, CVEs Next.js 15.5.18,
  Tijuana gap investigation refutada, /evaluacion expert single-page.

## Next steps
- Merge `sprint-h-map-first-2026-05-17` → main con `--no-ff`.
- Push a main, verificar CI verde, redeploy Vercel.
- Considerar para H+1: backend `pv.monthly_kwh` real reemplazando
  perfil sintético del Sparkline.
