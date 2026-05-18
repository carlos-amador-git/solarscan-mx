# Cross-polinización agrorentable-geosuite → solarscan-mx
**Fecha:** 2026-05-17 (post Sprint H8) · **Status:** propuesta para cross-audit Gemini

---

## Lo que TIENE agrorentable que solarscan NO

### 1. Mode selector inicial (3 cards grandes)
Antes del wizard, el usuario elige cómo entrar:
- **🎤 Por voz** (IA extrae datos hablando) — `Mic` icon, verde
- **✍️ Manual paso a paso** (recomendado) — `PenLine` icon, azul, destacado con ring
- **📊 Referencia FIRA** (datos oficiales pre-cargados) — `TrendingUp`, teal, badge "Nuevo"

Cada card es una superficie grande clickeable con icono, título, descripción + chip.

### 2. WizardStepper EXPLÍCITO con UI visible
`WizardStepper.tsx` (369 líneas) implementa:
- Círculos numerados con icon o número, escala 1.05 cuando activo
- Estados: `completado` (check verde) / `activo` (ring + escala) / `pendiente` (gris)
- Conectores entre pasos
- Mobile: `shortTitle`, Desktop: `title` (max-w-[80px] para no romper layout)
- aria-current="step", aria-label completo, `useWizard` hook
- Validación por paso (`validate: () => boolean | string`)

Ejemplo agrorentable:
```
[1] MapPin  → [2] Sprout → [3] Calendar → [4] Wallet → [5] BarChart3
Ubicación    Cultivo      Cuándo         Costos        Resultados
```

### 3. Naming CONVERSACIONAL de pasos
- "¿Dónde está tu parcela?" (no "1. Ubicación")
- "¿Qué vas a sembrar?" (no "2. Cultivo")
- "¿Cuándo y cómo manejarás riesgos?"
- "¿Cuáles son tus costos?"
- "Tu Análisis de Rentabilidad"

Tono: pregunta directa, segunda persona, sin jerga.

### 4. ScenarioSimulator post-resultados (`ScenarioSimulator.tsx`, 448 líneas)
"¿Qué pasa si...?" interactivo:
- 2 sliders: Rendimiento (multiplier 0.5-1.5) + Precio (multiplier 0.5-1.5)
- Número animado en vivo (rAF + ease-out cubic, similar a nuestro `RollingNumber`)
- Indicador de punto de equilibrio
- Gauge visual de rentabilidad
- Botón "Reset" a valores originales

### 5. RisksAndRecommendationsPanel
2 cards lado a lado, max 3 items cada una:
- **Riesgos** (left, border-yellow-400): "Tu margen ROI es <10%", "Cultivo con plagas"
- **Tips** (right, border-blue-400, 💡): "Considera FIRA seguros", "Reduce 1 jornal"

### 6. Save & Compare
- `SavedCalculationsPage.tsx` — lista persistente backend
- `CompareCalculationsPage.tsx` — 2-3 escenarios lado a lado
- Naming automático: "Maíz en Texcoco, Edomex"

### 7. Validation por paso (gating real)
`WizardStepper` lee `step.validate()` — devuelve `true` o un mensaje de error que se muestra como red toast. Sin paso válido, no avanza.

### 8. Voice input (`VoiceAnalyzerV2`)
Usuario habla, LLM extrae: stateId, municipalityId, cropId, hectares, irrigationType, fertilizerCost, salePrice, pestPressure. Importa al wizard con un botón "Usar en calculadora".

### 9. FIRA quick analysis path
Atajo dedicado a "explorar costos oficiales con simulador". Pre-llena el form con datos verificables (`FIRAReference.calculator_mapping`). El user puede saltar directo a personalizar.

---

## Lo que TIENE solarscan que agrorentable NO

1. **Map-First fullbleed** — paradigma 100vw/100vh (agro usa wizard centered max-w-4xl)
2. **Fly-to cinematográfico** post-search
3. **Sparkline 12 meses** (`MonthlySparkline.tsx`)
4. **RollingNumber** animado para big values
5. **Tabs Física | Financiera** en resultados
6. **Drawing del techo** sobre satelital (Sprint H8)
7. **Brújula azimut grande** sobre el mapa
8. **Quick preview** "~X kWh/año" antes de submit
9. **Progressive disclosure** por touched flags
10. **POPULAR_ALIASES + ranking municipal** (cancun → Benito Juárez)
11. **EstimateDisclaimer** con honestidad sobre bias +13-33% vs PVGIS

---

## Diagnóstico: qué traer y por qué

### ALTO valor / BAJO costo — Sprint I (estimado 8h)

#### I1. Mode selector inicial (3 cards) — 2h
**Por qué:** la página de inicio asume que el usuario sabe llenar el form. Un selector inicial baja la fricción cognitiva.
**Implementación:** 3 cards al cargar, antes del wizard:
- "📄 Sube tu recibo CFE" — XML ingestion (ya existe `ReceiptUploader`)
- "✏️ Manual paso a paso" — wizard actual (recomendado)
- "🏠 Casa típica" — preset 5kWp en CDMX/Mérida/Tijuana
**Estado:** la lógica de ingest CFE ya está; solo falta el shell de selección.

#### I2. WizardStepper visible — 3h
**Por qué:** el progressive disclosure (Sprint H3) es invisible — el usuario no sabe cuántos pasos faltan ni puede saltar atrás. Un stepper UI visible:
- Bajo el header del form, antes de las sections
- Muestra `1 Ubicación · 2 Sistema · 3 CFE` con dots y check
- Click en step ya completado → vuelve a editar
**Implementación:** crear `WizardStepper.tsx` portado, integrar con el state `locationTouched/systemTouched` que ya existe.

#### I3. Naming conversacional — 1h
**Por qué:** "1. Ubicación" es robótico; "¿Dónde está tu casa?" es conversacional.
**Implementación:** cambio en i18n strings:
- `steps.location: "¿Dónde está tu casa?"`
- `steps.system: "¿Qué sistema quieres instalar?"`
- `steps.consumption: "¿Cuánto pagas a CFE?"`

#### I4. Risks & Tips panel post-resultado — 2h
**Por qué:** los resultados dan números pero no insights accionables. Un panel breve con riesgos + tips genera "ahora qué hago".
**Implementación:** componente con 2 cards lado a lado. Heurísticas client-side desde `EstimateResponse`:
- ⚠ Si `pv.specific_yield < 1400` → "Tu factor de planta es bajo. Probable orientación subóptima — considera azimut 180°".
- ⚠ Si `payback.years > 8` → "Payback >8 años. Considera ajustar tarifa CFE o ampliar sistema".
- 💡 Si `economics.annual_savings_mxn > investment.low / 8` → "Tu inversión paga en <8 años, muy por encima del CETE actual".
- 💡 Si `tariff_category === 'DAC'` → "Estás en tarifa DAC — tu ahorro por kWh es máximo. Excelente caso para solar".

### MEDIO valor / MEDIO costo — Sprint J (estimado 6h)

#### J1-J3. ScenarioSimulator post-resultados — 6h
**Por qué:** el usuario quiere ver "¿y si pongo 7 kWp en vez de 5?" sin re-llenar el form.
**Implementación:** dentro del tab `Financiera`:
- 2 sliders: capacidad (2-15 kWp), tarifa-CFE-inflation (0-10%/año)
- Debounced refetch (300ms) a `/estimate` cuando cambian
- `RollingNumber` reusa para el annual_kwh / payback
- "Restablecer" botón para volver a valores originales

### ALTO costo / DIFERIR — Sprint K+

#### K1. Save & Restore (localStorage MVP) — 8h
Persistir cálculos por sesión + UI `/mis-calculos`. Útil pero no crítico — el usuario residencial típico hace 1 cálculo, no 10.

#### K2. CompareCalculationsPage — 6h
Comparar 2-3 escenarios lado a lado. Útil cuando hay `Save` activo, no antes.

#### K3. Voice input — 16h+
Requiere LLM backend (Whisper transcripción + GPT/Claude extracción). Alto costo, audiencia limitada (residencial puede teclear). **Diferir** hasta tener métricas reales de mobile usage.

#### K4. CalculatorContext (state machine global)
Agro tiene un `useCalculator` context que maneja todo el state del wizard. Solarscan ya tiene `MapShellContext` para shell-related state, pero el form state vive en `EstimatorForm` local. Si extendemos a 5+ pasos, valdría centralizar — pero para 3 pasos actuales sería over-engineering.

---

## Mi recomendación

**Hacer Sprint I (8h) AHORA** porque son cambios discretos que mejoran percepción inmediata:
- Mode selector → primer click más obvio
- Stepper visible → progreso percibido
- Conversational naming → tono más humano
- Risks/Tips → insights accionables

**Sprint J (Scenario simulator) en una semana** después de validar Sprint I con users.

**Sprint K diferido** hasta tener señal de demanda (Save+Compare) o mobile-heavy traffic (Voice).

---

## Lo que NO traería de agrorentable

1. **Voice input ahora**: ROI bajo vs costo de integración LLM.
2. **Modo "experto" (clásico)**: solarscan ya tiene `/evaluacion` para esto.
3. **Mobile drawer pattern**: nuestro responsive H7 ya funciona bien.
4. **FIRA reference**: no aplica — equivalente sería "CFE pre-loaded scenarios" pero pierde el control que el user tiene sobre lat/lon exactos.

Cross-audit Gemini debe responder:
1. ¿Sprint I es el priority correcto, o algo del Sprint K debería subir?
2. ¿Hay features de agrorentable que omití y son críticas?
3. ¿El "mode selector inicial" puede confundir vs simplificar?
4. ¿Risk de over-engineer con stepper visible cuando ya hay progressive disclosure?
