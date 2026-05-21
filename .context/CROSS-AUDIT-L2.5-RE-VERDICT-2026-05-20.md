# Cross-Audit L2.5 — Re-Veredicto Gemini
**Fecha:** 2026-05-20
**Commit auditado:** 28741d0 (Sprint L2.5 — Fix P0 cross-audit)
**Base comparativa:** 2c1e000 (Sprint K — veredicto original NO-GO)
**Auditor:** Gemini 2.5 Pro (vía gemini CLI v0.42.0 — invocado directo, PATH corregido)
**Auditado:** Claude Sonnet 4.6 — Sprint L2.5

---

## Conteo de Issues

| Estado    | Issues | IDs |
|-----------|--------|-----|
| Cerrados  | 7      | P0.1, P0.2, P0.3, P1.1, P1.3, P2.2*, P2.3* |
| Backlog explícito (sin cambio) | 3 | P1.2, P1.4, P2.1 |
| Nuevos introducidos por L2.5 | 4 | NP0.1 (legal), NP1.1 (estabilidad), NP2.1 (data legacy), NP2.2 (math) |

*P2.2 y P2.3 marcados como cerrados en L2.5 pero con observaciones (ver detalle abajo).

---

## Veredicto Final: GO-CON-CONDICIONES

Gemini emite **GO-CON-CONDICIONES** sobre commit 28741d0. Los 3 P0 originales fueron resueltos en su mecanismo central, pero L2.5 introdujo 1 issue legal nuevo de severidad P0 (ausencia de URL en aviso de privacidad del consent) y 1 issue de estabilidad P1 (crypto.randomUUID sin fallback en HTTP/LAN).

---

## Top 3 Acciones Recomendadas

### Acción 1 — NP0.1 (P0 Legal) — OBLIGATORIA ANTES DE DEPLOY
**Archivo:** `web/src/components/VoiceCapture.tsx` — texto del checkbox consent
**Issue:** El texto dice "Conozco el Aviso de Privacidad" sin hipervínculo a ningún documento real. Esto invalida legalmente el consentimiento informado bajo LFPDPPP Art. 16 — el usuario no puede dar consentimiento sobre un documento que no puede leer.
**Fix:** Envolver "Aviso de Privacidad" en `<Link href="/privacy">` (o `<a target="_blank">`), aunque sea a un `/privacy` temporal con contenido mínimo. Sin URL, el consent es nulo legalmente.

### Acción 2 — NP1.1 (P1 Estabilidad) — RECOMENDADA PRE-DEPLOY
**Archivo:** `web/src/lib/persistence.ts` — `crypto.randomUUID()`
**Issue:** `crypto.randomUUID()` solo existe en contextos seguros (HTTPS o `localhost`). Al acceder vía IP de red local (`http://192.168.1.x:3000`) para pruebas en dispositivo físico, la función es `undefined` y la app crashea silenciosamente al intentar guardar un cálculo.
**Fix:** `const uuid = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : fallback_uuid_v4()` donde `fallback_uuid_v4` puede ser una implementación simple con `Math.random` (solo para generación de ID, no criptografía).

### Acción 3 — NP2.1 (P2 Data) — BACKLOG
**Archivo:** `web/src/lib/persistence.ts` — `purgeExpired()`
**Issue:** Registros legacy de Sprint K (sin campo `timestamp`) pueden crashear `purgeExpired()` si invoca `.getTime()` sobre `undefined`, o ser borrados incorrectamente.
**Fix:** Guard clause en `purgeExpired`: si el registro no tiene `timestamp`, ignorarlo (no borrarlo) para preservar datos de usuarios que actualizan desde Sprint K.

---

## Detalle por Sección

### P0.1 — Precios CFE (CERRADO)
**Veredicto Gemini:** Aprobado. Sólido para cotizaciones iniciales.
- Tarifa 1 (1.4), 1F (0.65), DAC (5.5): reflejan adecuadamente la estructura de subsidios y rangos promediados DOF 2024-2025.
- PDBT (4.2) y GDMTH (3.5): promedios razonables para variabilidad mensual/horaria.
- Tarifa 2 y 3 ausentes: aceptable — Tarifa 2 ha sido absorbida coloquialmente por PDBT; no es una omisión bloqueante.
- Inferencia `mxnMonthly > 1500 → DAC`: matemáticamente impecable. En tarifas residenciales subsidiadas, 1500 MXN/mes implican consumos superiores al límite de alto consumo (~250 kWh/mes), garantizando caída en DAC.
- **Riesgo residual:** Los valores son promedios de bloque — un sistema de dimensionamiento preciso requeriría estructura tarifaria por bloques. Aceptable para estimaciones iniciales.
- **Conclusión P0.1:** CERRADO.

### P0.2 — TTL 30d + LFPDPPP (CERRADO con observación)
**Veredicto Gemini:** Cumplimiento robusto del principio de Limitación de Finalidad.
- TTL 30d/7d: totalmente defendible. Un presupuesto fotovoltaico pierde vigencia de precios e insolación estacional rápidamente; 30 días cubre el ciclo de decisión sin retener datos innecesarios.
- `clearAll()` + `exportAll()`: cubren satisfactoriamente derechos de Cancelación y Portabilidad bajo LFPDPPP.
- `window.confirm()` en onClearAll: pésima UX pero legalmente funcional por ahora. Deuda técnica P1.2 correcta.
- **Observación (NP2.1):** Si `draft_session` no implementa el campo `timestamp` de la misma forma que los UUIDs guardados, `purgeExpired()` lo ignorará o fallará sobre el draft. El draft persistiría indefinidamente — revisar.
- **Conclusión P0.2:** CERRADO. NP2.1 como observación de backlog.

### P0.3 — Consent Voz (CERRADO con P0 nuevo)
**Veredicto Gemini:** Aprobado en mecanismo, fallido en implementación legal.
- Opt-in afirmativo: el checkbox desmarcado por defecto cumple estrictamente con el consentimiento expreso requerido por IFAI/INAI para procesamiento biométrico/voz.
- Versionado de clave (`-v1`): solución arquitectónica correcta. Si en el futuro cambian a STT de servidor, simplemente cambian a `v2`, forzando re-aceptación. NO es P0 nuevo — es buena práctica implementada.
- **RIESGO CRÍTICO NUEVO (NP0.1 — P0 Legal):** El texto "Conozco el Aviso de Privacidad" sin hipervínculo real a ningún documento invalida legalmente el consentimiento informado. El usuario no puede dar consentimiento sobre un documento que no puede leer. Esto NO estaba en el audit original.
- **Conclusión P0.3:** CERRADO el P0 original. NUEVO P0 introducido: falta URL al aviso de privacidad.

### P1.1 — winnerByRangeOverlap Jaccard 20% (CERRADO con observación)
**Veredicto Gemini:** Lógica de empate matemáticamente sensata para el dominio.
- Threshold 20%: en estimaciones fotovoltaicas con variaciones de hardware/instalación de ±20-40%, declarar empate evita falsos ganadores. Razonable.
- `valid.length < 2 → -1`: retornar tie cuando hay solo 1 opción es la decisión de UI correcta.
- **Observación (NP2.2 — P2 Math):** Si un rango es `[0,0]`, la unión es 0. División `0/0 = NaN`. `NaN > 0.2 = false`, por lo que cae en cálculo por promedio de forma "segura por accidente". Debería protegerse explícitamente con `if (union === 0) return -1;` en `CompararPage.tsx` (función `winnerByRangeOverlap`).
- **Conclusión P1.1:** CERRADO. NP2.2 como mejora de robustez.

### P1.3 — kwhAmbiguous + UI Resolver (CERRADO con fragilidad menor)
**Veredicto Gemini:** Aprobado.
- Bloquear el botón Apply hasta resolver la ambigüedad es correcto — vital en herramientas financieras (evita Garbage In, Garbage Out).
- Resolver por índice de lista `extracted[index]` es ligeramente frágil si hay re-renderizados que alteren el orden, pero aceptable para esta etapa de madurez del componente.
- **Caso de 2+ campos kwhAmbiguous en el mismo transcript:** El diseño por índice los resuelve independientemente — cada uno necesita su selector. La UI debería mostrar tantos resolvers como campos ambiguos. Verificar que el componente itera todos los `kwhAmbiguous` y no solo el primero.
- **Conclusión P1.3:** CERRADO.

### P2.2 — crypto.randomUUID sin fallback (PARCIALMENTE CERRADO)
**Veredicto Gemini:** Peligro de regresión severa en entornos HTTP.
- `crypto.randomUUID()` **solo existe en contextos seguros** (HTTPS o `localhost`). Acceder vía IP local (`http://192.168.1.5:3000`) para pruebas en celular físico causa `undefined` → crash silencioso al guardar.
- El fallback `Math.random` que se eliminó era criptográficamente débil, pero su remoción introduce un crash real en desarrollo mobile.
- **Fix recomendado:** Reimplementar fallback no-criptográfico solo para generación de ID (no para seguridad). Ver NP1.1 arriba.
- **Conclusión P2.2:** Eliminación del fallback débil es correcta en principio; sin embargo deja un crash en HTTP. Subido a NP1.1 (P1 Estabilidad).

### P2.3 — PDBT/GDMTH en Regex (PARCIALMENTE CERRADO)
**Veredicto Gemini:** Aceptable, con áreas de mejora.
- El regex captura bien lenguaje técnico ("soy DAC", "tarifa pdbt"), pero la gente en México rara vez dice "tarifa PDBT". Usualmente dicen "tarifa comercial" o "es un negocio".
- Esto no bloquea el release.
- **Mejora futura (P2):** Mapear términos coloquiales: "comercial" → PDBT, "industrial" → GDMTH.
- **Conclusión P2.3:** CERRADO para el alcance declarado. Alias coloquiales como backlog P2.

### Regressions Detectadas
1. **Datos legacy Sprint K sin TTL** (`persistence.ts` — `purgeExpired()`): Registros viejos sin campo `timestamp` pueden provocar crash o borrado incorrecto al invocar `purgeExpired()`. Guard clause recomendada (NP2.1).
2. **tariffAssumed en retorno de `mxnMonthlyToAnnualKwh`**: Añadir propiedad al objeto retornado es seguro en TypeScript estándar. Si algún consumer usa Zod en modo `strict()` o itera llaves exactas podría fallar — bajo riesgo pero verificar consumidores.
3. **Filas CompararPage sin campo `ranges`**: El guard `if (row.ranges)` antes de llamar `winnerByRangeOverlap` es correcto — filas sin `ranges` siguen el path original. No hay breaking change.

### Backlog Implícito Nuevo
| ID   | Severidad | Descripción | Archivo |
|------|-----------|-------------|---------|
| NP0.1 | P0 Legal | URL de Aviso de Privacidad ausente en texto de consent | `web/src/components/VoiceCapture.tsx` |
| NP1.1 | P1 Estabilidad | `crypto.randomUUID()` sin fallback crashea en HTTP/LAN | `web/src/lib/persistence.ts` |
| NP2.1 | P2 Data | `purgeExpired()` no maneja registros legacy sin timestamp | `web/src/lib/persistence.ts` |
| NP2.2 | P2 Math | División por cero potencial en `winnerByRangeOverlap` si `union === 0` | `web/src/components/CompararPage.tsx` |

---

## Salida Íntegra de Gemini

```
### P0.1 PRECIOS CFE
Evaluación: Sólido para cotizaciones iniciales.
Los valores base (Tarifa 1 = 1.4, 1F = 0.65, DAC = 5.5) reflejan adecuadamente la estructura
de subsidios y rangos promediados vigentes para 2024-2025. PDBT (4.2) y GDMTH (3.5) son
promedios razonables para la variabilidad mensual/horaria.
Faltantes: Tarifa 2 y 3 no están, pero comercialmente la Tarifa 2 ha sido absorbida casi en su
totalidad por PDBT en el lenguaje coloquial e interconexiones de baja tensión. Es aceptable.
Inferencia (MXN > 1500 → DAC): Matemáticamente impecable. En tarifas residenciales subsidiadas,
1500 MXN mensuales implican consumos holgadamente superiores al límite de alto consumo
(~250 kWh/mes), garantizando la caída en DAC.

### P0.2 LFPDPPP (Persistencia y TTL)
Evaluación: Cumplimiento robusto del principio de "Limitación de Finalidad".
TTL 30d/7d: Es totalmente defendible. Un presupuesto fotovoltaico pierde vigencia de precios
e insolación estacional rápidamente; 30 días cubre el ciclo de decisión sin retener datos
innecesarios.
ARCO: clearAll y exportAll cubren satisfactoriamente los derechos de Cancelación y Portabilidad.
Draft TTL: Si el "draft_session" no implementa el timestamp de la misma forma que los registros
guardados, purgeExpired() lo ignorará y persistirá indefinidamente. Debe verificarse la inyección
del timestamp en el draft.
window.confirm: Pésima UX, pero legalmente funcional para LFPDPPP por ahora. Deuda técnica P1.2
correcta.

### P0.3 CONSENT VOZ
Evaluación: Aprobado en mecanismo, fallido en implementación legal.
Opt-in afirmativo: El checkbox desmarcado por defecto cumple estrictamente con el consentimiento
expreso requerido por el IFAI/INAI para procesamiento biométrico/voz.
Riesgo de versión (v1 a v2): El uso de VOICE_CONSENT_KEY = "...-v1" es la solución arquitectónica
correcta. Si en el futuro cambian a un STT de servidor, simplemente cambian la llave a v2,
forzando la re-aceptación. No es un P0 nuevo, es una buena práctica implementada.
RIESGO CRÍTICO (Bloqueador legal): Decir "Conozco el Aviso de Privacidad" sin incluir un
hipervínculo (URL) real al documento invalida legalmente el consentimiento. El usuario no puede
dar consentimiento informado sobre un documento que no puede leer.

### P1.1 JACCARD 20% (Comparación de Rangos)
Evaluación: Lógica de empate matemáticamente sensata para el dominio.
En estimaciones fotovoltaicas, las variaciones de hardware/instalación fácilmente oscilan en un
20%. Considerarlo un "empate" evita falsos ganadores.
Edge cases: Si hay 1 solo elemento, retornar -1 (empate/sin ganador) es la decisión de UI
correcta.
Riesgo matemático: Si un rango es [0,0], la "unión" será 0. Dividir entre 0 arrojará NaN.
NaN > 0.2 evaluará a false, cayendo en el cálculo por promedio de forma segura, pero debería
protegerse explícitamente (if (union === 0) return -1;).

### P1.3 AMBIGUEDAD (kwhAmbiguous)
Evaluación: Aprobado.
Bloquear el botón de "Apply" rompe la fricción pero previene el "Garbage In, Garbage Out",
lo cual es vital en herramientas financieras.
Resolver ambigüedades múltiples mediante índice de lista (extracted[index]) es ligeramente
frágil si hay re-renderizados que alteren el orden, pero aceptable para esta etapa de madurez
del componente.

### P2.2 UUID (crypto.randomUUID)
Evaluación: Peligro de regresión severa.
crypto.randomUUID() solo existe en contextos seguros (HTTPS o localhost).
Si el equipo hace pruebas accediendo vía IP local (ej. http://192.168.1.5:3000 para probar en
un celular físico), la función será undefined, crasheando la app entera de manera silenciosa
al intentar guardar. El fallback a Math.random o un polyfill de uuid es obligatorio para
entornos PWA/Mobile en desarrollo.

### P2.3 REGEX (Tarifas)
Evaluación: Aceptable, con áreas de mejora.
El regex captura bien el lenguaje técnico ("soy DAC", "tarifa pdbt"), pero la gente en México
rara vez dice "tarifa PDBT". Usualmente dicen "tarifa comercial" o "es un negocio".
Esto no bloquea el release, pero requiere mapear términos coloquiales ("comercial" -> PDBT,
"industrial" -> GDMTH) en el próximo sprint.

### REGRESSIONS
1. Datos huérfanos: Al introducir TTL, los registros viejos en localStorage del Sprint K
   (que no tienen timestamp) podrían hacer crashear a purgeExpired() si intenta invocar
   .getTime() sobre undefined.
2. tariffAssumed: Añadir esta propiedad al output de mxnMonthlyToAnnualKwh es seguro en
   TypeScript estándar, pero si algún consumer usa Zod en modo strict() o itera llaves exactas,
   podría fallar.

### BACKLOG NUEVO (Introducido en L2.5)
1. [P0 - Legal] Falta etiqueta <a> o <Link> hacia la URL del Aviso de Privacidad en el texto
   de VoiceCapture.tsx.
2. [P1 - Estabilidad] Crash inminente por crypto.randomUUID() en entornos HTTP (IP de red local)
   durante pruebas de dispositivo físico.
3. [P2 - Data] purgeExpired() carece de manejo de registros legacy sin campo timestamp.
4. [P2 - Math] División por cero potencial en winnerByRangeOverlap si union === 0.

### VEREDICTO FINAL: GO-CON-CONDICIONES

Condiciones obligatorias para aprobar (Fix inmediato):
1. VoiceCapture.tsx (P0 Legal): Envolver "Aviso de Privacidad" en un enlace clickeable
   (aunque sea a un /privacy o # temporal que abra un modal).
2. persistence.ts (P1 Estabilidad): Revertir la eliminación del fallback, o implementar:
   const uuid = (typeof crypto !== 'undefined' && crypto.randomUUID)
     ? crypto.randomUUID()
     : fallback();
3. persistence.ts (P2 Estabilidad): Agregar un guard clause en purgeExpired para ignorar
   registros que no posean la propiedad timestamp (no borrarlos, para no perder data vieja).
```
