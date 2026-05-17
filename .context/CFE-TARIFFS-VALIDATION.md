# CFE-TARIFFS-VALIDATION — Sprint F4

**Fecha:** 2026-05-16 | **Dataset:** `data/cfe_tariffs_2026_abril.json`
**Scraped:** 2026-04-27 (abril 2026)
**Días desde scrape:** 20 ✅ (ok)

## Hallazgo crítico (Gemini blind spot B parcialmente confirmado)

El portal **app.cfe.mx devuelve HTTP 403 a TODO acceso programático**
(probado con `requests`, `urllib`, y el sandbox `ctx_fetch_and_index`).
El portal tiene WAF/bot challenge: la única vía de obtener tarifas
vigentes es navegador real, posiblemente autenticado.

**Implicación:** no podemos detectar drift automáticamente. El dataset
depende de re-scrape manual mensual. Esto **NO refuta** la posibilidad
de que las cifras estén obsoletas, sino que **confirma el riesgo**.

## Resumen

- Total issues: **0**
  - 🔴 Errors: **0**
  - 🟡 Warnings: **0**
  - 🔵 Info: **0**

### Estructura

✅ Sin hallazgos.

### Cobertura (categorías y regiones)

✅ Sin hallazgos.

### Sanity de precios (rango y monotonía)

✅ Sin hallazgos.

### Round-trip (loader)

✅ Sin hallazgos.

## Veredicto

✅ **Dataset estructuralmente sano** — sin errores, frescura OK.

## Procedimiento de actualización manual

1. Abrir en navegador (sesión real) cada URL de `data/cfe_tariffs_*.json`:
   - https://app.cfe.mx/aplicaciones/ccfe/tarifas/TarifasCRECasa/Tarifas/Tarifa1.aspx
   - .../Tarifa1A.aspx, .../Tarifa1B.aspx, ..., .../Tarifa1F.aspx
   - .../TarifaDAC.aspx
2. Para cada página, copiar la tabla de bloques al nuevo JSON
   `data/cfe_tariffs_YYYY_MES.json` siguiendo el schema actual.
3. Mantener `iva_included: false` y `currency: "MXN"`.
4. Actualizar `scraped_at` con ISO 8601 UTC.
5. Correr `pytest tests/unit/test_cfe_tariffs.py tests/unit/test_tariff_loader.py`.
6. Correr `.venv/bin/python tools/cfe_tariffs_validation.py` y verificar veredicto.
7. Commit con mensaje `data: refresh CFE tariffs YYYY-MM`.

## Recomendaciones de hardening (futuros sprints)

- Considerar cargar tarifas desde **CRE / Diario Oficial** (PDFs
  mensuales con resolución firmada, sin WAF).
- Añadir CI check semanal que solo dispare en `freshness_status != ok`
  para notificar al CEO sin bloquear despliegues.
- Persistir histórico (`data/cfe_tariffs_*.json` versionado) para
  poder reproducir cálculos pasados al cambiar la tarifa vigente.
