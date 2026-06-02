# HANDOFF — Deploy (Coolify + Vercel/HF)
**Área:** infraestructura / deploy | **Última actualización:** 2026-06-01

## Estado: LISTO para Coolify (build limpio verificado)
Guía completa para Carlos: **`.context/DEPLOY-READINESS.md`** (patrón de renta-saas).

## Topología de prod actual
- **Frontend:** Vercel — `solarscan-mx.vercel.app` (rediseño map-first + geoloc + localidades, desplegado 2026-06-01).
- **Backend:** Hugging Face Spaces — `Marxito-solarscan-mx-api.hf.space` (`f76bc1f`, con localidades vía Git LFS).
- **Coolify:** destino nuevo (Carlos). 2 recursos Dockerfile: API (`Dockerfile.api`, ctx raíz, :8000) + Web (`web/Dockerfile`, ctx `web/`, :3000).

## Lo que Carlos DEBE configurar (o rompe)
1. **CORS — el #1 que rompe:** `SOLARSCAN_ALLOWED_ORIGINS` (API, runtime env) = dominio EXACTO del web. Sin esto la web carga pero toda llamada da CORS error.
2. **`NEXT_PUBLIC_API_BASE` como BUILD ARG del web** (no runtime) = dominio de la API. Se hornea en el bundle; si cambia → rebuild.
3. Volumen persistente en `/cache` (API) para cache PVGIS.

## Fixes aplicados para Coolify (commit `abc29bb`, verificados con docker build+run)
- `Dockerfile.api`: `COPY data/ ./data/` (296k localidades + CFE, faltaban).
- `pyproject.toml`: `fiona>=1.10` (wheels; el pin `<1.10` rompía build limpio vs GDAL nuevo).
- `web/Dockerfile`: `ARG NEXT_PUBLIC_API_BASE` antes de `npm run build`.
- `.dockerignore`: excluye `data/geo-localidades/` (JSON crudos 14MB; el CSV sí entra).

## Verificado en contenedor (lo que Coolify corre)
`/health` 200 · `/v1/geo/search?q=Tepoztlan`→localidades 208ms · `/estimate`→7854 kWh. pytest 517.

## Smoke post-deploy (del checklist)
- [ ] `GET /health` → `{"status":"ok"}`
- [ ] `GET /v1/geo/search?q=Tepoztlan` → localidades (confirma `data/` en imagen)
- [ ] `POST /estimate` lat/lon CDMX → `pv.annual_kwh > 0`
- [ ] Web carga + búsqueda de ubicación muestra resultados (confirma CORS ok)

## Pendiente / no bloqueante
- Endpoint `/detect` (osmnx) depende de Overpass externo; si Coolify bloquea outbound, `/detect` falla pero `/estimate` y `/geo` siguen.
- `@app.on_event("startup")` usa API deprecada de FastAPI (warning, no rompe); migrar a lifespan cuando se toque.
