# DEPLOY — solarscan-mx

**Última actualización:** 2026-05-16
**Stack de deploy:**
- Backend (FastAPI + pvlib) → **Railway** vía `Dockerfile.api`
- Frontend (Next.js 15) → **Vercel** (builder Next.js nativo)
- Cache PVGIS-TMY: volumen Railway montado en `/cache`

## Pre-requisitos

- CLIs instaladas: `railway` (4.58+), `vercel` (50.x+), `gh`.
- Cuentas activas en Railway y Vercel.
- `railway login` (browser-auth) y `vercel login` previamente hechos.

## Paso 1 — Backend en Railway

```bash
cd /Users/Marx/Projects/solarscan-mx

# Crear proyecto + linkear al repo
railway init solarscan-mx

# El build usa Dockerfile.api (declarado en railway.json).
# Configurar env vars críticos:
railway variables set SOLARSCAN_RATE_LIMIT_ESTIMATE="20/minute"
railway variables set SOLARSCAN_RATE_LIMIT_EXPERT_ESTIMATE="10/minute"
railway variables set SOLARSCAN_LOG_LEVEL="WARNING"

# Provisional: permitir cualquier origen hasta tener URL Vercel.
# Se reemplaza después en Paso 3.
railway variables set SOLARSCAN_ALLOWED_ORIGINS="https://*.vercel.app"

# Deploy (build + start). Tarda ~5-8 min por GDAL.
railway up

# Generar dominio público
railway domain
# → solarscan-mx-production-xxxx.up.railway.app
```

Validar:
```bash
curl https://<railway-domain>/health
# {"status":"ok","service":"solarscan-mx"}
```

## Paso 2 — Frontend en Vercel

```bash
cd /Users/Marx/Projects/solarscan-mx/web

# Linkear proyecto a Vercel
vercel link --yes

# Setear env var apuntando a Railway
vercel env add NEXT_PUBLIC_API_BASE production
# Pegar: https://<railway-domain>

# Deploy
vercel --prod
# → https://solarscan-mx.vercel.app (o nombre asignado)
```

Validar:
```bash
curl -I https://<vercel-domain>/
curl -I https://<vercel-domain>/evaluacion
# Ambos 200 OK
```

## Paso 3 — Cerrar loop CORS

```bash
cd /Users/Marx/Projects/solarscan-mx

# Actualizar Railway con el dominio Vercel real
railway variables set SOLARSCAN_ALLOWED_ORIGINS="https://<vercel-domain>,https://*.vercel.app"

# Trigger redeploy backend (los env var changes requieren restart)
railway up --detach
```

Validar end-to-end:
- Abrir https://<vercel-domain>/evaluacion
- El sticky header debe llenar con kWh real (== backend responde + CORS OK)
- Si CORS falla, devtools console mostrará "blocked by CORS"

## Costos esperados

| Servicio | Plan | Costo mensual |
|---|---|---|
| Railway Hobby | 5 USD crédito incluido | ~5 USD/mes |
| Vercel Hobby | Free (no commercial) | 0 USD |
| Railway Postgres (futuro) | Opcional, +5 USD/mes | — |

## CORS — bug típico

Si el experto reporta "no funciona", revisar:
1. `SOLARSCAN_ALLOWED_ORIGINS` en Railway contiene el dominio Vercel exacto (sin trailing slash, con `https://`).
2. Devtools → Network → la request a `/v1/expert-estimate` debe tener `Origin: https://<vercel>` y la response `Access-Control-Allow-Origin: https://<vercel>`.
3. Si Vercel hace preview deploys con dominio diferente cada push, Railway debe incluir `https://*.vercel.app` en allowed origins.

## Cache PVGIS-TMY

Cada llamada a `/estimate` o `/v1/expert-estimate` descarga TMY de PVGIS la primera vez para esa lat/lon (~3-5 segundos), luego cachea localmente en `/cache`. Railway monta un volumen persistente — el cache sobrevive a redeploys.

## Rollback

```bash
# Backend
railway down  # detiene servicio
railway up --detach <commit-sha-anterior>

# Frontend
vercel rollback <deployment-id>
```

## Recreación desde cero

Si pierdes los proyectos Railway/Vercel, todo el config está en el repo:
- `railway.json` → build + healthcheck
- `web/vercel.json` → framework Next.js
- `.env.example` → env vars documentadas
- `Dockerfile.api` → imagen API completa

Solo necesitas repetir Paso 1 → 2 → 3.
