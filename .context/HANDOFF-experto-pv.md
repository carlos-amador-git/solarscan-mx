# HANDOFF — Experto en Física Fotovoltaica

**Para:** Experto PV externo asignado por Marx (P0.3 del Plan Estratégico).
**Última actualización:** 2026-05-16.

## URLs en producción

| Servicio | URL |
|---|---|
| Frontend (página técnica de evaluación) | https://solarscan-mx.vercel.app/evaluacion |
| Backend Swagger UI | https://Marxito-solarscan-mx-api.hf.space/docs |
| Endpoint POST expert-estimate | https://Marxito-solarscan-mx-api.hf.space/v1/expert-estimate |
| Health | https://Marxito-solarscan-mx-api.hf.space/health |

**El experto NO necesita instalar nada localmente** — abre la URL del
frontend y empieza a evaluar. Primera llamada puede tardar ~8-10s por
descarga PVGIS-TMY (después queda en cache hasta el siguiente redeploy).

## Limitaciones conocidas (Sprint F1-F3 cerraron parte; F4-F5 pendientes)

- **`include_hourly=true` rechazado con HTTP 501** hasta que se instrumente
  `pvlib.ModelChain.results` para exponer POA/AC reales. Mientras tanto
  el experto puede usar:
  · `tools/tijuana_perez_investigation.py` (ya commiteado).
  · `tools/zero_loss_comparison.py` (Sprint F3, ver abajo).
  · El endpoint regular `/estimate` para mediciones agregadas.
  Si el experto pide hourly explícitamente, abrir un sprint para
  conectar `instrumented_simulate` con `chain.results.poa_global` y
  `chain.results.ac`.
- **Resiliencia upstream PVGIS + Overpass** — ya cerrado en Sprint F2.
  `tenacity.retry` 3 attempts + wait_exponential + timeout=30s aplicado
  a `get_pvgis_tmy`, `get_pvgis_hourly` y `ox.features_from_bbox`.
- **Bias +13-33% vs PVGIS server-side** — es exactamente lo que pedimos
  diagnosticar. 3 investigaciones cerradas SIN encontrar la causa:
  · `.context/TIJUANA-GAP-INVESTIGATION.md` (Sprint E0, refuta
    transposition y cell-temp).
  · `.context/ZERO-LOSS-COMPARISON.md` (Sprint F3, refuta doble
    contabilidad de pérdidas — el bias persiste casi idéntico en
    zero-loss: +12.5%/+13.6%/+32.9% vs +13.7%/+14.7%/+34.2%, diff
    solo +1.1–1.4% atribuible a pérdidas).
  · El bug está aguas arriba en la descomposición DNI/DHI, el IAM
    physical, o el modelo de claridad atmosférica del TMY local
    vs PVGIS server. Requiere experto.

## TL;DR

Construimos una página técnica `/evaluacion` para que un experto en
física fotovoltaica audite el modelo `solarscan-mx`. La página permite
editar 22 supuestos en vivo, ve la cascada de pérdidas, comparativa
vs PVGIS server-side y descargar todos los cálculos como JSON/CSV.

Sabemos que tenemos un **sesgo positivo +13–33% vs PVGIS server-side**.
Ya descartamos por experimento dos hipótesis simples (transposición
difusa, modelo térmico). Necesitamos diagnóstico.

## Cómo arrancar

### Backend
```bash
cd solarscan-mx
.venv/bin/uvicorn solarscan_mx.api.main:app --reload --port 8000
```

### Frontend
```bash
cd web
npm install
npm run dev
# Abrir http://localhost:3000/evaluacion
```

### Solo API (sin frontend)
```bash
curl -X POST http://localhost:8000/v1/expert-estimate \
  -H "Content-Type: application/json" \
  -d @scripts/expert_case_nicolas_romero.json | jq
```

## Lo que el experto necesita revisar

1. **Cascada de pérdidas** — ¿la secuencia (GHI → POA → DC_STC →
   T_cell → PVWatts_losses → AC) es físicamente correcta?
2. **Defaults físicos** — ¿son industry-standard para MX residencial?
3. **PR-IEC61724** — ¿implementación correcta?
4. **Uncertainty RSS** — ¿método y sigmas razonables?
5. **El bias** — ¿por qué nuestro modelo sobreestima vs PVGIS server-side?

## Archivos de referencia

| Archivo | Contenido |
|---|---|
| `.context/CASO-EVALUACION-EXPERTO.md` | Caso de prueba + preguntas |
| `.context/TIJUANA-GAP-INVESTIGATION.md` | Investigación bias + hallazgos |
| `src/solarscan_mx/pv_calculation/pvwatts_chain.py` | Motor PV base |
| `src/solarscan_mx/pv_calculation/losses_breakdown.py` | Cascada instrumentada |
| `src/solarscan_mx/pv_calculation/pr_iec61724.py` | PR (tradicional + weather-corrected) |
| `src/solarscan_mx/pv_calculation/uncertainty_bands.py` | P50/P90/P95 RSS |
| `src/solarscan_mx/api/main.py` (handler `expert_estimate`) | Endpoint completo |
| `tools/tijuana_perez_investigation.py` | Script reproducible Sprint E0 |
| `tools/temp_model_investigation.py` | Script complementario T_cell models |

## Stack técnico

- Python 3.11 + pvlib 0.13.x + FastAPI
- Next.js 15 + TypeScript + Tailwind v4 + shadcn/ui
- PVGIS-SARAH2 TMY (vía pvlib.iotools.get_pvgis_tmy)
- Tests: 466 pytest + 40 Vitest + 16 Playwright E2E

## Contacto

Marx — mdsamca2025@gmail.com — github.com/MarxCha
