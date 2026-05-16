# Plan estratégico solarscan-mx — post-investigación competencia
**Fecha:** 2026-05-15 | **Base:** INVESTIGACION-COMPETENCIA-2026-05-15.md | **Estado actual:** 94/100 audit, 265 tests, branch `sprint-implement-2026-05-15` (13 commits)

## 1. Distintivo elegido

> **"El estimador solar más honesto y trazable de México. Open source, datos oficiales verificables, API pública gratuita."**

Tres ejes de comunicación:
- **Honestidad técnica**: disclaimer de sesgo +13-33% visible, fuentes citadas por fila (Acuerdo CRE A/064/2018), código abierto.
- **Datos reales del usuario**: XML CFDI como input diferenciador (nadie más en MX).
- **Plataforma para desarrolladores**: API pública con OpenAPI docs para que instaladores chicos integren sin pagar Aurora Solar.

## 2. Matriz impacto vs esfuerzo

### Quick wins (alto impacto, bajo esfuerzo) — Sprint A
1. **Output: número de paneles recomendados** (cálculo derivado de `capacity_kw / panel_w`, panel típico 550 W). 1h.
2. **Output: payback (tiempo de amortización en años)** (`inversion / ahorro_anual`). Rangos de costo MXN/kWp típicos MX (12,000-18,000). 1h.
3. **Output: rango de inversión estimada** (low/mid/high con asunciones documentadas). 1h.
4. **Card de "honestidad"** en home: 3 íconos (open source, fuentes oficiales, API pública) con links. 1h.

### Medium effort (alto impacto, medio esfuerzo) — Sprint B
5. **Mapa interactivo para seleccionar ubicación** (Leaflet + OSM tiles, click → bbox auto). 4h.
6. **NPV/IRR con inputs financieros explícitos** (tasa de descuento, inflación CFE, vida útil). 3h.
7. **Form de "Conectar con instalador"** (lead-gen opcional al final, no obligatorio, GDPR/LFPDPPP compliant). 2h.
8. **Página /api con documentación pública** (linkea a /docs FastAPI + ejemplos curl/JS/Python). 2h.

### High effort (alto impacto, alto esfuerzo) — Sprint C (deferible post-MVP)
9. **Multi-idioma EN/ES** (i18n con next-intl). 4h.
10. **PWA installable** (manifest + service worker + offline cache). 3h.
11. **Marketplace ligero: comparar 2-3 cotizaciones** del usuario lado a lado. 8h.

### No hacer ahora (fuera de scope MVP)
- Análisis 3D del techo desde satélite (Project Sunroof) — caro, requiere API Google Solar.
- BESS / almacenamiento — out-of-scope MVP, deferido a v2.
- PPA / leasing — B2B, requiere alianza con financiero.
- App móvil nativa — Solfium ya lo cubre; PWA es el atajo.
- Monitoreo post-instalación — requiere hardware o integración inversores.

## 3. Sprints concretos para ejecución autónoma

| Sprint | Objetivo | Archivos clave | Criterio de aceptación |
|---|---|---|---|
| A1 | Paneles + payback + costo en /estimate response | `api/schemas.py`, `api/main.py`, frontend `ResultCard` | Tests verdes, response.economics añade 3 campos |
| A2 | Card "Honestidad" en home | `web/app/page.tsx`, nuevo `TrustCard.tsx` | Lighthouse a11y 100, sin emojis (usar lucide-react icons) |
| B1 | Mapa Leaflet con click-to-bbox | `web/components/LocationMap.tsx`, integrado a `EstimatorForm` | Click en mapa pre-llena lat/lon, bundle <180 kB |
| B2 | NPV/IRR con inputs financieros | `economics/financial.py`, `api/schemas.py`, `FinancialForm.tsx` | Tests `test_npv_irr.py`, default values documentados |
| B3 | Form opcional "Conectar con instalador" | `api/lead.py` (endpoint), `LeadForm.tsx` | LFPDPPP compliant, consent obligatorio, sin storage por defecto |
| B4 | Página /api con docs públicas | `web/app/api/page.tsx` | Ejemplos curl/JS/Python testeados, links a /docs FastAPI |

## 4. Loop de verificación entre sprints

Cada sprint:
1. **Code**: implementación + tests unitarios.
2. **Test**: `pytest` + `npm run build` + `npm run e2e` verdes.
3. **Lint**: `ruff check` + ESLint 0 errors.
4. **Audit mini**: revisar contra `AUDIT-FULL` categorías afectadas; score no debe bajar de 94.
5. **Commit**: rama feature, mensaje claro, Co-Authored-By.
6. **Cross-audit Gemini**: `/gemini review` del diff al cerrar cada Sprint A o B.

## 5. Métricas de éxito post-plan

Target al final del plan estratégico:
- Audit ≥96/100 (subimos 2 puntos al cubrir gaps).
- Tests ≥300 (hoy 265).
- Lighthouse mobile ≥95 mantenido.
- Outputs equivalentes a Solfium/OPS (paneles, payback, costo, NPV).
- Diferenciadores únicos: XML CFDI, API pública, trazabilidad de fuentes, disclaimer honesto.

## 6. Riesgos identificados

- **Bundle size**: Leaflet pesa ~150 kB. Mitigación: dynamic import + lazy load.
- **PVGIS rate limit**: si /estimate crece con NPV, cache TMY ya está. OK.
- **Lead-gen**: tentación de hacerlo obligatorio para monetizar. NO. Distintivo es honestidad → opcional siempre.
- **Datos de costo MXN/kWp**: rango debe ser verificable. Fuente: ANES (Asociación Nacional de Energía Solar) o CFE. Sin esa fuente, marcar como rango público de mercado con disclaimer.

## 7. Decisión pendiente del CEO

¿Procedemos con Sprint A (4 quick wins, ~4h) + Sprint B (4 medium, ~11h) en modo autónomo?
- Total estimado: 15h de trabajo, ~6 commits.
- Branch: nuevo `feature/competitive-parity-2026-05-15` desde main (después de mergear `sprint-implement-2026-05-15`).
- Modo: autónomo con loop de verificación + cross-audit Gemini entre sprints A y B.
- Bloqueo en: tests rojos no resolubles, decisión arquitectónica nueva, datos sin fuente verificable.
