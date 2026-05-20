# Cross-Audit I+J+K — Gemini
**Fecha:** 2026-05-19
**Commits auditados:** b0f4bcb..2c1e000
**Auditor:** Gemini 2.5 Pro (vía gemini CLI v0.42.0)
**Auditado:** Claude Opus 4.7 — Sprints I (I1-I6), J (Scenario Simulator), K (K1+K2+K3 bundle)

---

## Resumen ejecutivo

- **3 P0, 4 P1, 3 P2 issues**
- **Veredicto: NO-GO**

Bullets clave:
- **Matemática fotovoltaica rota:** La fórmula MXN→kWh usa 0.5 MXN/kWh para Tarifa 1 — un precio ficticio que sobredimensionaría sistemas 100-200%.
- **Riesgo Legal/Privacidad:** Coordenadas GPS + consumo CFE almacenados sin TTL; no hay consent opt-in para Web Speech API (Google STT).
- **Comparativas engañosas:** El winner en /comparar ignora la varianza de los rangos de inversión, pudiendo inducir decisiones incorrectas.
- **UX Inconsistente:** `window.prompt`/`window.confirm` y heurística `n>1500=anual` son frágiles en edge cases comunes.
- **Gaps de tests:** Huecos en lógica financiera y extracción de voz a pesar de 113 Vitest.

---

## P0 — Bloqueantes pre-deploy

### P0.1 — Cálculo de consumo CFE inválido (estimación fotovoltaica rota)
**Archivo:** `web/src/lib/voiceExtract.ts` — función `mxnMonthlyToAnnualKwh`
**Descripción:** La heurística usa `0.5` MXN/kWh para Tarifa 1 y `4.5` MXN/kWh para DAC. Ambos valores son incorrectos. La Tarifa 1 residencial tiene bloques: primeros 75 kWh ~$1.05-1.20/kWh, excedentes sustantivamente más caros. La DAC promedia $5.50-7.00/kWh en 2025. Usar 0.5 MXN/kWh provoca **sobreestimación del consumo del 100-200%**, dimensionando sistemas el doble de grandes de lo necesario. Esto fallaría cualquier due-diligence técnico del BID.
**Fix sugerido:** Reemplazar la heurística por una tabla estática local con precios CFE por tarifa y bloque (actualizable vía DOF), o delegar al backend que ya tiene la lógica de tarifas. Mostrar al usuario que la conversión MXN→kWh es una estimación con incertidumbre alta.

### P0.2 — Retención indefinida de datos sensibles (LFPDPPP)
**Archivo:** `web/src/lib/persistence.ts`
**Descripción:** Los cálculos guardados (UUID) almacenan lat/lon exactos, tariff_category y annual_consumption_kwh **sin TTL**. Solo `draft_session` expira a 7 días. Lat/lon + consumo energético + tarifa CFE constituyen PII que revela ubicación del hogar y nivel socioeconómico. Bajo LFPDPPP (principio de limitación de finalidad y plazo de conservación) y estándares BID, datos personales no deben retenerse indefinidamente.
**Fix sugerido:** Implementar TTL de 30-90 días también para cálculos UUID. Añadir botón "Borrar todos mis datos" visible en /mis-calculos.

### P0.3 — Consentimiento inválido para procesamiento de voz por terceros
**Archivo:** `web/src/components/VoiceCapture.tsx`
**Descripción:** Un `DialogDescription` informativo no es "consentimiento expreso" para transferir datos biométricos/de voz a Google STT (vía Chrome Web Speech API). LFPDPPP requiere opt-in afirmativo para datos sensibles. El modal muestra texto pero no solicita confirmación explícita antes de activar el micrófono.
**Fix sugerido:** Añadir checkbox obligatorio (no pre-marcado) antes de habilitar el botón "Comenzar", con texto: *"Acepto que mi voz sea procesada por el servicio de reconocimiento del navegador (ej. Google). Conozco el Aviso de Privacidad."* Guardar preferencia en localStorage para no re-pedir en sesiones futuras.

---

## P1 — Importantes (pre-deploy si tiempo permite)

### P1.1 — Comparación de inversión estadísticamente inválida
**Archivo:** `web/src/components/CompararPage.tsx` — función `winnerIndex`
**Descripción:** El ganador en la fila "inversión" usa el promedio `(low_mxn + high_mxn) / 2`. Si Sistema A = [50k-80k] MXN y Sistema B = [60k-70k] MXN, sus rangos se solapan: no hay ganador real. Declarar uno introduce falsa precisión y puede inducir decisiones de inversión incorrectas al usuario.
**Fix sugerido:** Si los rangos se solapan en más del 20% (`max(min_A, min_B) / min(max_A, max_B) > 0.8`), devolver -1 (empate). Mostrar nota "Rangos similares" en vez de Trophy.

### P1.2 — UX degradado por APIs síncronas del navegador
**Archivo:** `web/src/app/mis-calculos/page.tsx` / componente MisCalculosPage
**Descripción:** `window.prompt()` para renombrar y `window.confirm()` para eliminar bloquean el hilo principal, son inconsistentes con el diseño glassmorphism/shadcn del resto de la app, y fallan en PWA, WebViews (Android), o contextos con pop-ups bloqueados.
**Fix sugerido:** Reemplazar con componentes Dialog de shadcn/ui. Un Dialog inline de "Renombrar" con un Input y botones "Guardar"/"Cancelar". Un AlertDialog de "¿Eliminar?" con botón destructivo.

### P1.3 — Heurística de ambigüedad kWh frágil en edge cases reales
**Archivo:** `web/src/lib/voiceExtract.ts` — lógica `n > 1500 → anual`
**Descripción:** Un usuario en Tarifa 1F en verano o con DAC puede consumir 1600-2000 kWh en un **bimestre**. La heurística los clasificaría como consumo anual, recomendando un sistema cuatro veces más pequeño. El umbral 1500 es un magic number sin base en datos de consumo real MX.
**Fix sugerido:** Cuando la regex no captura unidad de tiempo, la UI debe preguntar explícitamente: *"¿Esos [N] kWh son mensuales, bimestrales o anuales?"* en lugar de adivinar. Retornar un campo `ambiguous: true` desde `extractFromTranscript` y manejarlo en VoiceCapture.tsx.

### P1.4 — Manejo frágil de IDs inválidos en /comparar
**Archivo:** `web/src/components/CompararPage.tsx` — `useEffect` de carga inicial
**Descripción:** Si el usuario navega manualmente a `/comparar?ids=abc,def` con IDs inexistentes (borrados por FIFO, manualmente, o inválidos), `calcs.length < 2` muestra el empty state pero sin feedback sobre qué salió mal. El FIFO de MAX_SAVED=20 puede borrar silenciosamente cálculos que el usuario intenta comparar.
**Fix sugerido:** Verificar IDs vs lista completa del localStorage al cargar. Si faltan IDs, mostrar toast: "Algunos cálculos no se encontraron — pueden haber sido eliminados. Ve a Mis cálculos para seleccionar nuevamente."

---

## P2 — Backlog

### P2.1 — Polimorfismo opaco del ID de sesión
**Archivo:** `web/src/lib/persistence.ts`
**Descripción:** `id: string` mezclando `"draft_session"` con UUIDs requiere checks mágicos (`id !== DRAFT_SESSION_ID`) en múltiples lugares. Es una deuda que crecerá si se añaden más tipos de sesión.
**Fix sugerido:** Separar semánticamente el draft (`activeDraft: CalculationInput | null`) de `savedCalculations: SavedCalculation[]`, usando diferentes claves de localStorage.

### P2.2 — UUID con fallback criptográficamente débil
**Archivo:** `web/src/lib/persistence.ts` — función `uuidv4`
**Descripción:** El fallback `Math.random()` tiene riesgo de colisión en localStorage compartido (p.ej. múltiples tabs). Aunque no es security-sensitive, la implementación casera es innecesaria.
**Fix sugerido:** Importar `uuid` de npm (ya puede estar en dependencias) o usar exclusivamente `crypto.randomUUID()` (disponible en todos los browsers modernos con HTTPS). Eliminar el fallback Math.random.

### P2.3 — Tarifas PDBT/GDMTH ausentes en voiceExtract
**Archivo:** `web/src/lib/voiceExtract.ts` — `VALID_TARIFFS`
**Descripción:** PDBT (pequeña empresa) y GDMTH (media tensión) son tarifas comunes en el mercado PyME solar MX pero no están soportadas. Limita la utilidad del voice MVP para un segmento importante.
**Fix sugerido:** Añadir `"PDBT"` y `"GDMTH"` a `VALID_TARIFFS` y al regex de detección de tarifas.

---

## Notas adicionales del auditor

**Sobre los supuestos financieros en /comparar:** Los valores NPV e IRR se muestran sin que el usuario vea los supuestos subyacentes (tasa de descuento, inflación CFE, degradación del panel). Para uso en evaluaciones BID/financiación bancaria, estos supuestos deben ser transparentes y citables. Se recomienda añadir un footnote en /comparar con los parámetros financieros usados.

**Sobre los tests existentes:** Los 113 Vitest verifican la extracción pero no incluyen tests parametrizados con tarifas reales CFE. Un test de regresión contra la tarifa real (`mxnMonthlyToAnnualKwh(2000, false)` debería producir ~1600 kWh/año con precio real, no ~48000 kWh/año con precio 0.5) habría capturado P0.1 antes del merge.

---

## Salida íntegra de Gemini

```
## P0 — Bloqueantes pre-deploy

1. **Cálculo de Consumo CFE Inválido (Estimación Fotovoltaica y Financiera)**
   - **Archivo:** `web/src/lib/voiceExtract.ts` (Líneas de `mxnMonthlyToAnnualKwh`)
   - **Descripción:** La heurística de conversión de MXN a kWh usa precios irreales. Asumir `0.5` MXN/kWh para tarifa 1 y `4.5` MXN/kWh para DAC es incorrecto. El bloque básico de Tarifa 1 ronda los `1.05 - 1.20` MXN, y el excedente supera los `3.50` MXN. La tarifa DAC promedia `5.50 - 7.00` MXN. Usar `0.5` provocará una **sobreestimación masiva (del 100% al 200%)** en el consumo energético, dimensionando sistemas solares el doble de grandes de lo necesario. Esto destruiría la credibilidad ante el usuario y fallaría cualquier due-diligence técnico del BID.
   - **Fix sugerido:** Reemplazar la heurística por una llamada al backend (o una tabla estática local actualizada) que mapee el costo marginal real y la estructura de bloques de la CFE por división tarifaria para el año actual.

2. **Violación de Privacidad por Retención Indefinida de Datos Sensibles**
   - **Archivo:** `web/src/lib/persistence.ts`
   - **Descripción:** Almacenar de forma permanente (sin TTL) coordenadas GPS exactas (`lat`, `lon`) cruzadas con el consumo energético y la tarifa en `localStorage` viola el principio de minimización y limitación de plazo de conservación de la LFPDPPP y estándares internacionales. Estos datos constituyen PII (Información de Identificación Personal) que revelan el nivel socioeconómico y la ubicación del hogar.
   - **Fix sugerido:** Implementar un TTL estricto (ej. 30 días) también para los cálculos guardados (UUIDs), no solo para el `draft_session`. Añadir una opción clara en la UI para purgar todos los datos locales.

3. **Consentimiento Inválido para Procesamiento de Voz por Terceros (LFPDPPP/GDPR)**
   - **Archivo:** `web/src/components/VoiceCapture.tsx`
   - **Descripción:** Mostrar un texto descriptivo en un modal (`DialogDescription`) no constituye "consentimiento expreso" para transferir datos biométricos o de voz a un tercero (Google STT vía Chrome). El BID y las regulaciones de privacidad requieren un "opt-in" afirmativo.
   - **Fix sugerido:** Añadir un checkbox obligatorio (no pre-marcado) en el Dialog antes de habilitar el botón "Comenzar", que diga explícitamente: *"Acepto que mi voz sea procesada por el servicio de reconocimiento del navegador (ej. Google) y conozco el Aviso de Privacidad"*.

## P1 — Importantes (resolver si hay tiempo)

1. **Invalidez Estadística en la Comparación de Inversiones (Finanzas)**
   - **Archivo:** `web/src/components/CompararPage.tsx`
   - **Descripción:** Determinar un "ganador" en la fila de inversión usando el promedio `(low_mxn + high_mxn) / 2` es un error metodológico grave. Si el Sistema A cuesta [50k - 80k] y el B cuesta [60k - 70k], sus bandas de incertidumbre se solapan ampliamente. Declarar ganador a uno induce al usuario a una falsa precisión.
   - **Fix sugerido:** Si los rangos (min_A, max_A) y (min_B, max_B) se cruzan en más del 20%, el algoritmo de `winnerIndex` debe devolver empate (`-1`).

2. **Degradación de UX por APIs Síncronas del Navegador**
   - **Archivo:** `web/src/lib/persistence.ts` / Interacciones en `/mis-calculos`
   - **Descripción:** El uso de `window.prompt` (renombrar) y `window.confirm` (eliminar) bloquea el hilo principal (Main Thread), luce poco profesional, rompe la inmersión en PWAs y falla en ciertos contextos embebidos (WebViews).
   - **Fix sugerido:** Reemplazar por componentes Dialog/Modal accesibles de `shadcn/ui` para gestionar la edición de nombres y la confirmación de borrado.

3. **Ambigüedad Frágil en Extracción de Voz (Lógica)**
   - **Archivo:** `web/src/lib/voiceExtract.ts`
   - **Descripción:** La heurística `n > 1500 → anual` es un "magic number" extremadamente frágil. Un usuario en Tarifa 1F en verano o DAC puede fácilmente consumir 1600 kWh en un bimestre. El sistema asumiría incorrectamente que es anual, recomendando un sistema minúsculo.
   - **Fix sugerido:** Si la regex no captura la unidad de tiempo, en lugar de adivinar, la función debe devolver el estado de la captura y la UI debe pedir aclaración al usuario (ej. *"¿Estos 1600 kWh son mensuales, bimestrales o anuales?"*).

4. **Vulnerabilidad de Robustez en Enrutamiento de Comparación**
   - **Archivo:** `web/src/components/CompararPage.tsx`
   - **Descripción:** No hay evidencia de un manejo robusto de estado si el usuario navega a `/comparar?ids=uuid-invalido` o si intenta comparar IDs que fueron borrados recientemente por la política FIFO (`MAX_SAVED=20`).
   - **Fix sugerido:** Validar la existencia de todos los IDs al montar la página. Si falta alguno, mostrar un "Empty State" o redirigir gracefully a `/mis-calculos` con un toast de error.

## P2 — Backlog

1. **Deuda Técnica: Polimorfismo del ID de Sesión**
   - **Archivo:** `web/src/lib/persistence.ts`
   - **Descripción:** Usar `id: string` mezclando `"draft_session"` con UUIDs obliga a hacer chequeos de tipo mágicos a lo largo de la app para no borrar o duplicar el borrador.
   - **Fix sugerido:** Separar semánticamente el borrador activo (`activeDraft: CalculationInput`) de la lista de cálculos finalizados (`savedCalculations: SavedCalculation[]`).

2. **Debilidad Criptográfica en Fallback de UUID**
   - **Archivo:** `web/src/lib/persistence.ts` (uuidv4)
   - **Descripción:** El fallback basado en `Math.random()` tiene alta probabilidad de colisión y es inseguro.
   - **Fix sugerido:** Aunque son IDs locales, usar una librería estándar como `nanoid` o importar el paquete `uuid` oficial en lugar de implementar una solución casera, delegando la responsabilidad a módulos probados.

3. **Incompletitud en Cobertura de Tarifas CFE**
   - **Archivo:** `web/src/lib/voiceExtract.ts` (`VALID_TARIFFS`)
   - **Descripción:** Las tarifas comerciales comunes para pequeños negocios (PDBT, GDMTH) están excluidas del regex, limitando la utilidad del MVP de voz para PyMEs.
   - **Fix sugerido:** Añadir PDBT y GDMTH a la tupla `VALID_TARIFFS` y a las reglas de extracción.

## Veredicto
**NO-GO**
El código actual no es apto para producción. El error en la conversión de MXN a kWh (P0.1) destruye la fiabilidad fundamental de la herramienta técnica. Adicionalmente, la retención indefinida de datos de geolocalización vinculados a perfiles de consumo, junto con la falta de consentimiento explícito para capturar audio, exponen al proyecto a violaciones de privacidad graves ante auditorías externas y leyes de protección de datos (LFPDPPP).

## Resumen ejecutivo
- **Matemática fotovoltaica rota:** La fórmula de conversión monetaria (0.5 MXN/kWh) es ficticia; subestimará drásticamente el costo de la energía y sobredimensionará los sistemas solares recomendados.
- **Riesgo Legal/Privacidad:** Se almacenan coordenadas GPS cruzadas con consumo sin TTL y no se obtiene consentimiento afirmativo (opt-in) para el uso de la API de reconocimiento de voz.
- **Comparativas engañosas:** El comparador toma decisiones de "ganador" ignorando la varianza estadística de las estimaciones financieras, pudiendo engañar a los usuarios.
- **UX Inconsistente:** Dependencia excesiva en APIs nativas obsoletas (`prompt`/`confirm`) y reglas heurísticas mágicas (`>1500=anual`) que causarán frustración en edge cases comunes.
- **Cobertura de Tests:** A pesar de haber 113 tests de Vitest, existen huecos masivos de validación en la lógica financiera y de extracción de voz que pasaron desapercibidos. Necesidad urgente de añadir unit tests para funciones predictivas/heurísticas.
```
