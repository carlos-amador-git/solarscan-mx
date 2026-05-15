# HANDOFF — Backend (FastAPI + Pydantic)
**Área:** API HTTP | **Última actualización:** 2026-05-15

## Capacidades del módulo

- **`GET /health`** — healthcheck simple `{status: ok}`
- **`POST /estimate`** — estimador PV principal: valida punto en MX,
  consulta PVGIS TMY, simula año con pvwatts_chain, opcionalmente calcula
  ahorro CFE si se proporciona tariff_category + annual_consumption_kwh
- **`POST /detect`** — detección OSM de techos en bbox: retorna polígonos,
  área total y `usable_area_m2` (≥50 m²), HTTP 422 en bbox vacía,
  cache local Overpass TTL 7d con bbox normalizado a 4 decimales
- **`POST /ingest/cfe-xml`** — multi-file 1-6 XMLs CFDI: parser 100%
  local agnóstico CFDI 3.3/4.0, valida consent (LFPDPPP), zero-disk-write
  garantizado por test
- **`POST /ingest/cfe-manual`** — captura manual (sin XML): tariff +
  state/muni opcional + 1-6 períodos bimestrales kWh, retorna
  `CFEReceiptExtraction` con `data_source='html'`
- **`GET /legal/aviso-privacidad`** — texto LFPDPPP versionado para UI

## Decisiones clave

- **CORS** restringido a `localhost:3000` y `127.0.0.1:3000` en dev. Producción
  debe override vía env var (no hardcode IPs)
- **Manejo de errores**: 422 para validación de entrada (BBox, tariff,
  empty result), 415 para content-type inválido en uploads, 413 para
  exceso de tamaño, 502 si PVGIS/Overpass externos fallan
- **Pydantic estricto en todos los schemas** (api/schemas.py + ingestion/schemas.py)
  con `Literal` para tariff_category — invalida valores tempranos
- 2026-05-08: pivote de extractor LLM (Anthropic Haiku) a `xml.etree` local
  por regla CEO "no APIs de pago" + LFPDPPP más simple sin terceros
- 2026-05-15: `/ingest/cfe-manual` NO requiere consent (a diferencia del
  XML), porque el form no toca RFC/nombre/dirección. El consent vive en UI
  solo por consistencia UX

## Capacidades NO disponibles

- **Autenticación / multi-tenant**: API pública sin auth. Para producción
  agregar API key o OAuth (módulo separado)
- **Persistencia**: cero DB. Cache Overpass en disco (`cache/`) excluido
  de git. Si se necesita historial de queries: requiere DB nueva
- **Webhooks o async streaming**: todos los endpoints son sync HTTP

## Tests y cómo correrlos

```bash
cd /Users/Marx/Projects/solarscan-mx
source .venv/bin/activate
pytest                                          # full suite (228 tests)
pytest tests/integration/ -v                    # integración API
pytest --cov=solarscan_mx.api.main              # cobertura del router
ruff check src/solarscan_mx/api/                # lint
uvicorn solarscan_mx.api.main:app --reload      # dev server :8000
```

Cobertura actual `api/main.py`: **91%** (target ≥90% cumplido).
Líneas no cubiertas: error paths poco probables (502 PVGIS down, DAC sin región).

## Próximos pasos del área

- **Sprint 4 (P0.2)**: el test E2E ejercitará todo el router en flow completo
- **Sprint 7 (P1.4)**: benchmark p95 latencia `/estimate` con `bench/measure_estimate.py`
- **Futuro**: rate limiting (slowapi), endpoint `/metrics` Prometheus,
  multi-tenant con API key
