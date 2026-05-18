# PLAN-current — Sprints I, J, K (post Sprint H8 Map-First)
**Origen:** cross-polinización agrorentable → solarscan + cross-audit Gemini 2026-05-17.
**Branch:** trabajo directo en `main` (base post Sprint H8 verde, deployada en `solarscan-mx.vercel.app`).
**Calidad > tiempo:** sin shortcuts, sin TODOs sin documentar.

## Cambios post-cross-audit Gemini 2026-05-17

1. **Orden Sprint I:** I4 (autosave) AL FINAL del sprint. Razón: validación dura I3 + risks I5 + FAB I6 deben asentarse ANTES de persistir, para no guardar estado corrupto.
   Nuevo orden: I1 → I2 → I3 → I5 → I6 → I4.
2. **Schema unificado I4↔K1:** I4 implementa el motor de `SavedCalculation` con un `id: 'draft_session'` reservado. K1 solo agrega UI de guardar formal con UUID. Cero migración.
3. **Voice K4:** regex-only va a fracasar para variantes naturales ("df", "baros"). Implemento backend `/v1/voice/extract` con Anthropic Claude Haiku (JSON estricto). Frontend Web Speech API (lang=es-MX) → POST transcript → backend devuelve `{city, capacity_kwp, monthly_pago_mxn}`. Si no hay API key → fallback regex con disclaimer "modo simple".
4. **Bundle <165 kB:** lazy-load ScenarioSimulator + VoiceInput + Dialog (FAB modal) con `next/dynamic({ssr:false})`. RisksAndTips inline (es chico).
5. **Testing gotchas:**
   - Playwright J2: `page.waitForResponse('**/estimate')` post-slider, no esperar al render.
   - `localStorage.clear()` en beforeEach de tests.
   - K2 fechas: `Intl.DateTimeFormat('es-MX', {timeZone:'America/Mexico_City'})` consistente entre CI y local.
   - K4 SpeechRecognition: mock global en `vitest.setup.ts` para evitar crash en jsdom.

---

## Sprint I — UX Conversacional + Persistencia + Validación dura

### I1 — Naming conversacional + i18n (1h)
**Objetivo:** convertir labels robóticos en preguntas humanas en ES y EN.
**Archivos:**
- `web/messages/es.json`, `web/messages/en.json` — `estimator.steps.*`
**Cambios:**
- ES: "1. Ubicación" → "¿Dónde está tu casa?"; "2. Sistema solar" → "¿Qué sistema quieres instalar?"; "3. Consumo CFE (opcional)" → "¿Cuánto pagas a CFE? (opcional)"
- EN equivalente conversacional.
**Aceptación:** Playwright snapshot muestra los nuevos H2 + progressive disclosure intacto.

### I2 — Progress Pill flotante (2h)
**Objetivo:** indicador de progreso minimalista que no rompa Map-First.
**Archivos:** `web/src/components/ProgressPill.tsx` (nuevo), `MapFirstShell.tsx`, `MapShellContext.tsx` (exponer touched flags).
**Implementación:**
- Pill flotante encima del form panel: `[1/3 · ¿Dónde está tu casa?]`.
- Cambia label + color al avanzar (1=neutral, 2=neutral, 3=amber cuando todos completos).
- Mobile: bajo el SiteNav.
**Aceptación:** Playwright valida transitions 1→2→3 al buscar y editar capacity.

### I3 — Hard validation gating (2h)
**Objetivo:** frenar valores absurdos antes de submit con feedback in-context.
**Archivos:** `web/src/lib/validation.ts` (nuevo), `EstimatorForm.tsx`, `MapFirstShell.tsx` (validación al aplicar polígono).
**Reglas:**
- Polígono: `area_m2 < 5 || > 50000` → warning toast + no aplica.
- Capacidad: `< 0.5 || > 50` kWp → aria-invalid.
- Consumo CFE: `< 600 || > 100000` kWh/año → aria-invalid.
- Submit: deshabilitar si hay ANY invalid en step relevante.
**Aceptación:** dibujar 2m² → warning amber; capacity 0 → input rojo; submit deshabilitado.

### I4 — localStorage MVP — autosave + restore (2h)
**Objetivo:** persistir estado para recuperar sesión.
**Archivos:** `web/src/lib/persistence.ts` (nuevo), `EstimatorForm.tsx`, `MapShellContext.tsx`.
**Schema versionado (v1):**
```ts
{ schemaVersion: 1, savedAt: ISO, lat, lon, capacity, tilt, azimuth, tariff, annualKwh, areaRecommendation }
```
- Debounced 500ms save.
- TTL 7 días.
- Badge "Restauramos tu última sesión · [Limpiar]" al montar si encontró state válido.
**Aceptación:** dibujar polígono + reload → polígono area_rec persiste; badge clickeable limpia.

### I5 — Risks & Tips panel post-resultado (2h)
**Objetivo:** insights accionables después de estimar.
**Archivos:** `web/src/components/RisksAndTips.tsx` (nuevo), `web/src/lib/insights.ts` (nuevo), `EstimatorForm.tsx`.
**Heurísticas client-side:**
- Risk: `specific_yield<1400` → "Factor de planta bajo. Revisa azimut/tilt".
- Risk: `payback.high>10` → "Payback alto — verifica tarifa CFE actualizada".
- Risk: `capacity_factor<0.15` → "CF<15%. Revisa orientación/sombra".
- Tip: `tariff==='DAC'` → "Tarifa DAC — solar genera ahorro máximo".
- Tip: `payback.low<5` → "Payback <5 años — excelente caso".
- Tip: si user dibujó polígono pero capacity es menor: "Tu techo permite más kWp — explora simulación".
**Layout:** 2 cards lado a lado dentro tab Física, debajo del sparkline.
**Aceptación:** Tijuana estimate → al menos 1 risk + 1 tip.

### I6 — FAB CFE secundario sobre el mapa (1h)
**Objetivo:** secondary CTA "Sube tu recibo" sin bloquear entrada al mapa.
**Archivos:** `web/src/components/CFEReceiptFAB.tsx` (nuevo), `MapFirstShell.tsx`.
**Implementación:**
- FAB bottom-right del mapa (no choca con escala Leaflet bottom-left ni con DrawingToggle top-right).
- Click abre Dialog con ReceiptUploader existente.
- Auto-llena tariff + annualKwh + scroll a step 3.
**Aceptación:** click FAB → modal → sube XML → form se llena → mark systemTouched para desbloquear step 3.

---

## Sprint J — Scenario Simulator

### J1 — Sliders UI (2h)
**Objetivo:** sliders interactivos en tab Financiera.
**Archivos:** `web/src/components/ScenarioSimulator.tsx` (nuevo), `web/src/components/ui/slider.tsx` (nuevo shadcn primitive), `EstimatorForm.tsx`.
**Sliders:**
- Capacidad: actual ± 50% (anclaje al original).
- Inflación CFE anual: 0-12% (default `financial.electricity_inflation_rate_used`).
**Aceptación:** sliders renderizan; drag funciona; valores en pantalla.

### J2 — Debounced refetch + delta vs original (2h)
**Objetivo:** mover slider → re-estimar live → mostrar delta.
**Archivos:** `ScenarioSimulator.tsx`, reusa `RollingNumber.tsx`.
**Implementación:**
- 400ms debounce, AbortController para cancelar previo.
- Overlay sutil "Recalculando…".
- Badge `+12% vs original` para annual_kwh y payback.
**Aceptación:** mover capacidad 5→10kWp → annual_kwh sube, payback baja, deltas visibles.

### J3 — Reset + polish (2h)
**Objetivo:** UX pulido.
**Archivos:** `ScenarioSimulator.tsx`.
**Implementación:**
- Botón "↺ Restablecer originales" anima sliders de vuelta.
- Mini gauge payback: 🟢<5 / 🟡5-10 / 🔴>10.
- `aria-live` para anunciar cambios.
**Aceptación:** flow completo Tijuana → simulator → reset.

---

## Sprint K — Save & Compare + Voice MVP

### K1 — Schema cálculos persistidos (2h)
**Objetivo:** estructura para guardar N escenarios.
**Archivos:** `web/src/lib/persistence.ts` (extender I4), `web/src/lib/types.ts` (extender).
**Schema:**
```ts
type SavedCalculation = {
  id: string; // uuid v4
  name: string; // auto "Casa en Mérida · 5kWp"
  createdAt: string; // ISO
  input: { lat, lon, capacity, tilt, azimuth, tariff?, annualKwh?, areaRec? };
  output: EstimateResponse;
};
```
- API: `saveCalculation`, `listCalculations`, `deleteCalculation`, `getCalculation`.
- Max 20 cálculos (FIFO al exceder).
**Aceptación:** unit tests vitest cubren save/list/delete con 3+ items.

### K2 — Página /mis-calculos (2h)
**Objetivo:** UI listar + cargar cálculos.
**Archivos:** `web/src/app/mis-calculos/page.tsx` (nuevo), `EstimatorForm.tsx` (botón "💾 Guardar"), `SiteNav.tsx` (link condicional).
**Implementación:**
- Botón "💾 Guardar este cálculo" en result panel (ambos tabs).
- /mis-calculos: cards con nombre, fecha, annual_kwh, payback.
- Click card → load en / via query param `?restore=<id>`.
- Selección múltiple → CTA "Comparar seleccionados (max 3)".
**Aceptación:** guardar 2 cálculos → ver en /mis-calculos → cargar uno → form pre-poblado.

### K3 — Página /comparar (3h)
**Objetivo:** tabla comparativa lado a lado.
**Archivos:** `web/src/app/comparar/page.tsx` (nuevo), `web/src/components/ComparisonTable.tsx` (nuevo), `SiteNav.tsx`.
**Implementación:**
- `?ids=uuid1,uuid2,uuid3` (max 3).
- Tabla con métricas en filas, escenarios en columnas:
  - Generación anual (kWh), Yield específico, Inversión rango, Payback rango, NPV, IRR.
- Highlight mejor (emerald) y peor (amber) por métrica.
- Mini-mapa con markers de las 3 ubicaciones.
**Aceptación:** comparar 2 escenarios (CDMX 5kWp vs Mérida 7kWp) — tabla con deltas; mini-mapa muestra 2 markers.

### K4 — Voice input MVP (4h)
**Objetivo:** usuario habla, sistema extrae ciudad + capacidad + tarifa via regex.
**Archivos:** `web/src/components/VoiceInput.tsx` (nuevo), `web/src/lib/voiceExtraction.ts` (nuevo).
**Implementación:**
- Web Speech API (`webkitSpeechRecognition` / `SpeechRecognition`), lang=es-MX.
- Botón 🎤 en mapa (junto al CFE FAB).
- Transcript en vivo en un Dialog mientras habla.
- Al stop: parse simple por regex:
  - `(?:en|de) (?<city>[a-zA-ZáéíóúñÁÉÍÓÚÑ ]+?)` → fuzzy match contra `/v1/geo/search`.
  - `(\d+(?:\.\d+)?)\s*(?:kw|kilowatts?|kilo watt)` → capacity kWp.
  - `(\d+)\s*paneles?` → capacity ≈ N × 0.4 kWp.
  - `(\d+(?:[\.,]\d+)?)\s*pesos?(?:\s+(?:al|por)\s+(?:mes|bimestre))?` → estimar annual_kwh inverso por tarifa default.
- Preview con campos extraídos + "Aplicar" / "Descartar".
- Fallback: si SpeechRecognition no soportada → mensaje + esconder botón.
**Aceptación:** click 🎤 → decir "estoy en Cancún, tengo un sistema de 5 kilowatts" → preview con city=Cancún, capacity=5.

---

## Loop de verificación entre sub-sprints

Después de cada Iₙ, Jₙ, Kₙ:

1. `npm run lint` → 0 errors.
2. `npm test -- --run` → todo verde.
3. `npm run build` → verde, bundle <190 kB home.
4. Playwright check específico del sub-sprint (snapshot rápido + 0 consola errores).
5. Commit + push con Co-Authored-By.
6. Esperar CI verde (≤5min usualmente) antes de avanzar al siguiente sub-sprint.

**Pausa solo si:**
- CI rojo no resoluble en <30min.
- Decisión arquitectónica nueva no contemplada.

---

## Métricas objetivo cierre I+J+K

- Tests vitest: 63 → 78+ (15 nuevos: persistence, validation, insights, voiceExtraction, etc).
- Bundle home: 124 → <165 kB.
- Lighthouse mobile: a11y=100, bp≥95, seo≥95 mantenido.
- CI verde tras cada uno de los ~13 pushes.
- Cero Voice/LLM deps añadidas en bundle (Web Speech API es nativa).

---

## Decisiones clave

- **Voice K4 sin LLM:** regex + fuzzy search. LLM extraction se difiere a Sprint L si hay demanda.
- **localStorage v1 versionado:** schemaVersion explícito para futuro migrate.
- **No nuevos endpoints server-side:** reuso de `/v1/geo/search` + `/estimate` + `/v1/ingest/cfe-xml`.
- **FAB CFE NO bloqueante:** evita el anti-pattern del modal-de-entrada killer del Map-First wow factor (Gemini cross-audit veredicto).
