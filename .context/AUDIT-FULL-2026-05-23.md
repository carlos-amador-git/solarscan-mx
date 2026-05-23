# AUDIT-FULL-2026-05-23 — Veredicto: 92/100 (GO)

**Estado:** Post-Sprint M (Cleanup + Storage v2 + Map-First)
**Auditor:** Gemini CLI (Líder Estratégico)
**Fecha:** 2026-05-23

## Resumen Ejecutivo
La aplicación ha alcanzado un nivel de madurez técnica y legal sobresaliente tras los Sprints H al M. La transición al paradigma **Map-First** ha transformado la UX de un formulario estático a una herramienta de diseño interactivo. La implementación de **Storage v2** resuelve las deficiencias de privacidad (LFPDPPP) detectadas en auditorías previas, y la corrección de la **distribución mensual PV** (hourly→monthly real) elimina la mayor fuente de incertidumbre técnica para expertos.

**Veredicto: 🟢 GO.** El sistema es defendible técnica y legalmente para una fase de piloto o auditoría externa (BID).

---

## Calificaciones por Categoría

### 1. Arquitectura y Performance (24/25)
- **Map-First Shell:** Implementación impecable de `pointer-events-none` en capas superiores para permitir interacción con el mapa base sin perder controles de UI.
- **Lazy Loading:** Uso extensivo de `dynamic(ssr:false)` para componentes pesados (Leaflet, Radix Dialogs, VoiceCapture), manteniendo el First Contentful Paint bajo.
- **State Management:** `MapShellContext` centraliza eficientemente la ubicación y el estado del wizard sin prop-drilling.
- *Nota:* p95 de `/estimate` se mantiene en ~40ms (con cache) y ~3s (frio PVGIS), dentro de límites aceptables.

### 2. Correctitud Técnica (23/25)
- **PVWatts L3:** La agregación de `monthly_kwh` a partir de datos horarios reales de PVGIS es un avance crítico vs. el perfil sintético previo.
- **Economics:** El motor de facturación CFE maneja correctamente categorías tarifarias y DAC.
- **Expert-Estimate:** La instrumentación de la cascada de pérdidas permite transparencia total para usuarios técnicos.
- *Minor Finding:* `simulate_annual_pvgis_server` aún no devuelve `monthly_kwh`, aunque el engine local `pvwatts` (default) sí lo hace.

### 3. UX y Diseño (18/20)
- **Estética:** Glass-morphism consistente, SiteNav refinado y `ProgressPill` para feedback visual del flujo.
- **Interactividad:** El `ScenarioSimulator` permite exploración "what-if" rápida, y el dibujo de polígonos en mapa facilita la estimación de capacidad.
- **Accesibilidad:** Uso de `aria-live`, labels descriptivos y soporte para `prefers-reduced-motion` en animaciones numéricas.

### 4. Seguridad y Privacidad (14/15)
- **Storage v2:** Separación física de Draft (7 días TTL) y Saved (30 días TTL). Cumple con minimización de datos.
- **LFPDPPP:** Funcionalidades de `clearAll()` y `exportAll()` (portabilidad) presentes y probadas.
- **Voice Consent:** Implementado `VOICE_CONSENT_KEY` en localStorage para asegurar que el procesamiento de voz es opt-in.
- *Nota:* Se verificó la ausencia de secretos en el código y PII en logs.

### 5. Robustez y Testing (13/15)
- **Cobertura:** Suite de tests unitarios e integración robusta (100+ tests). Golden paths de Playwright cubren los flujos críticos (Save & Compare, Simulator, Map-First).
- **Resiliencia:** `upstream_retry` implementado para fallos en PVGIS.
- *Oportunidad:* Aumentar tests de stress en el `ScenarioSimulator` para validar race conditions en debounced refetch (aunque `AbortController` está presente).

---

## Hallazgos Críticos (Resueltos)
- **[FIXED] P0 Heurística MXN→kWh:** Ahora se usa consumo anual real o estimado via `estimated_annual_kwh`.
- **[FIXED] P0 LocalStorage PII:** Storage v2 implementa TTL y purga automática.
- **[FIXED] P0 Consentimiento Voz:** VoiceCapture ahora requiere click y guarda estado de "granted".

## Recomendaciones para Sprints Futuros
1. **Sincronización Engines:** Homologar `pvgis_server.py` para que también devuelva `monthly_kwh` y así permitir comparativas mensuales entre motores.
2. **Offline Support:** Mejorar el Service Worker para permitir consultas de cálculos guardados sin conexión (solo lectura de localStorage).
3. **Analytics Ético:** Considerar una instancia de Plausible o similar (sin cookies) para medir el drop-off en el wizard sin comprometer la política de "no tracking".

---

**Resultado Final: 92/100**
*Comparativa: AUDIT-FULL-2026-05-16 (79/100). Mejora neta: +13 pts.*
