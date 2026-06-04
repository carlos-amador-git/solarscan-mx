# HANDOFF — Deploy (Coolify + Vercel/HF)
**Área:** infraestructura / deploy | **Última actualización:** 2026-06-04 (ver Addendum al final)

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

---

## Addendum 2026-06-04 — Coolify local (InterServer): config de las 2 variables

Verificado de nuevo en el runtime de Coolify (`node server.js` standalone): landing en `/`,
estimador en `/estimar`, todos los assets 200. La landing NO depende del backend (carga
completa aunque el API esté caído). El `/estimar` funcional depende SOLO de estas 2 vars.

### ⚠️ Error frecuente detectado: cruzar las variables
Cada variable vive en un servicio y su valor apunta al **otro**. Es el cruce más fácil de
equivocar (ya pasó: se agregó `SOLARSCAN_ALLOWED_ORIGINS` al servicio WEB por error — ahí
es variable muerta, Next.js no la lee; solo la lee el API en `api/main.py:108`).

| Variable | Va en el servicio | Su valor = dominio del | Tipo |
|---|---|---|---|
| `NEXT_PUBLIC_API_BASE` | **WEB** | **API** | **BUILD arg** (se hornea) |
| `SOLARSCAN_ALLOWED_ORIGINS` | **API** | **WEB** | runtime env |

### Pasos exactos
**Servicio WEB:**
1. Env var `NEXT_PUBLIC_API_BASE` = URL pública del API, **sin `/` final**.
2. ✅ Marcar casilla **Build Variable / Build Time** (si no, queda el default
   `http://127.0.0.1:8000` de `web/src/lib/constants.ts:21` y el navegador le pega a su
   propia laptop).
3. **Redeploy CON rebuild** (no restart) — es build arg, hay que reconstruir la imagen.
4. (La `SOLARSCAN_ALLOWED_ORIGINS` que se agregó aquí por error: borrar o ignorar, es inocua.)

**Servicio API:**
1. Env var `SOLARSCAN_ALLOWED_ORIGINS` = origen público del WEB (esquema+host, **sin `/`
   final, sin path**). Múltiples = separados por coma.
2. Restart basta (no necesita rebuild).

### Caveat "local InterServer"
`/estimar` hace fetch **client-side** → el navegador del experto debe poder resolver la URL
del API. El API DEBE tener dominio público propio en Coolify; si solo es accesible por la
red interna de Docker, el navegador no lo alcanza y el estimador falla aunque CORS esté bien.

### Diagnóstico rápido (DevTools → Network en `/estimar`)
- Request va a `127.0.0.1:8000` → build arg no horneado (casilla build-time o faltó rebuild).
- Request va al dominio correcto pero error CORS en consola → mismatch de
  `SOLARSCAN_ALLOWED_ORIGINS` (revisar `http`/`https`, `www`/no-`www`, `/` final).
