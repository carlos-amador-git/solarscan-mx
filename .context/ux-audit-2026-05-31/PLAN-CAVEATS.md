# PLAN — Caveats & follow-ups UX (2026-05-31)

Rama: `feat/home-redesign-mapfirst`. Orden por **importancia** (impacto en
calidad/UX visible al usuario), no por esfuerzo. Calidad > tiempo.

Se commitea por item; se verifica (tsc+lint+vitest+screenshot, e2e cuando aplica)
antes de pasar al siguiente.

---

## P0 — #1 · EstimatorForm: layout para contexto map-first  ⬅ EN CURSO
**Problema:** `EstimatorForm` usa internamente `grid gap-8 lg:grid-cols-2`
(col izq = form pasos 1/2/3; col der = preview/result). En el panel flotante
angosto (≤440px) del shell map-first eso se ve apretado/recargado — es el resto
del "se ve horrible".
**Enfoque:**
1. Prop `variant: "page" | "panel"` (default "page" para no romper otros usos).
   En "panel": layout de **una columna** (form arriba, resultado/preview debajo
   o como card flotante de resultado al estilo agrorentable).
2. MapFirstShell pasa `variant="panel"`.
3. Si el stack vertical queda muy alto → extraer `EstimatorResultPanel` y
   renderizarlo como panel flotante separado (derecha del mapa, donde estaba el
   placeholder), compartiendo estado vía MapShellContext.
**Riesgo:** medio (componente 1246 líneas; e2e del flujo estimador). Mitigar con
variant default intacto + verificación e2e.
**Verificación:** screenshot desktop+móvil, vitest, e2e full-flow Estimador.

## P1 — #2 · /evaluacion: jerarquía y respiro (Gemini)
- Scorecards de métricas clave (Producción P50, Ahorro) por encima del waterfall,
  tipografía contundente.
- Agrupar secciones en `<Card>` con `space-y-12`/`gap-8`.
- Acentos verdes (`bg-emerald-500/10 text-emerald-800`) para valores positivos.
**Riesgo:** bajo. **Verificación:** screenshot + e2e evaluacion.

## P1 — #3 · /comparar: empty state ilustrado + CTAs
- Empty state inmersivo (`min-h-[400px]`, icono `GitCompare` grande, título + CTA).
- Consolidar CTAs (header back-link ya limpio; quitar duplicado si hay cálculos).
**Riesgo:** bajo. **Verificación:** screenshot + e2e comparar.

## P2 — #4 · /mis-calculos: micro-interacciones
- Hover/focus en cards guardadas (`hover:-translate-y-1 hover:shadow-lg
  focus-within:ring-2`).
- Framer Motion stagger en el listado.
**Riesgo:** bajo (Framer Motion ya en deps). **Verificación:** screenshot.

## P2 — #5 · /api: estado de copiado
- Botones copiar → ícono `Check` verde 2s tras click.
**Riesgo:** muy bajo.

## Infra — #6 · CORS del preview Vercel
**Problema:** el backend HF (`SOLARSCAN_ALLOWED_ORIGINS`) no incluye dominios de
preview Vercel → `/estimate` bloqueado por CORS en el preview (la home se ve, pero
no estima). Producción NO afectada (tiene su origin permitido).
**Enfoque:** agregar patrón de preview (`*.vercel.app` del proyecto o el dominio
preview estable) a `SOLARSCAN_ALLOWED_ORIGINS` del HF Space + redeploy backend
(repo separado, clone+sync, build ~6-10 min). Outward-facing → confirmar antes.
**Importancia:** media — afecta validación del preview, no producción.

## Tech debt — #7 · Test flaky `missingIds`  ✅ RESUELTO (2026-06-01, d7e6111)
**Causa raíz REAL** (al fin diagnosticada midiendo en browser, no adivinando):
el CTA del banner es `<a href="/mis-calculos">` pero el Button de Base UI le
pone `role="button"` (no "link"). El test usaba `banner.getByRole("link", …)`
→ el rol esperado nunca coincidía de forma consistente. **El banner aparece en
~930-1055ms (medido 5×) → NUNCA fue timing/hidratación.**
**Fix:** localizar el CTA por `a[href="/mis-calculos"]` + verificar texto.
Verificado: 6/6 repeticiones aisladas + suite E2E completa 20/20 verde.

**Lección (intentos fallidos previos, 2026-05-31):** adiviné "timing" sin
medir. `waitForLoadState("networkidle")` lo EMPEORÓ (HMR websocket nunca
idle); subir timeout 5→15s no arregló nada. La regla: **medir el síntoma real
en el browser antes de proponer fix.** Ver [[feedback_verificar_en_browser_no_tsc_sandbox]].

---

### Notas de ejecución
- Servers locales activos: front :3055, backend :8055 (CORS incluye :3055).
- Preview actual: https://solarscan-lgnp18lm9-marxs-projects-bb530f2b.vercel.app
  (tras muro auth Vercel). Re-deploy preview tras cada item visible relevante.
