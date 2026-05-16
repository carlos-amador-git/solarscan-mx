# DEPLOY — solarscan-mx

**Última actualización:** 2026-05-16
**Stack de deploy:**
- Backend (FastAPI + pvlib) → **Fly.io** vía `Dockerfile.api` + `fly.toml`
- Frontend (Next.js 15) → **Vercel** (builder Next.js nativo)
- Cache PVGIS-TMY: volumen Fly.io (`pvgis_cache`) montado en `/cache`

**Nota:** Railway se descartó porque su trial expiró y requiere upgrade.
Fly.io tier free (Hobby) es suficiente para demo y soporta scale-to-zero.

## Pre-requisitos

- CLIs instaladas: `fly` (0.4+), `vercel` (50.x+), `gh`.
- Cuentas activas en Fly.io y Vercel.
- `fly auth login` (browser-auth) y `vercel login` previamente hechos.

## Paso 1 — Backend en Fly.io

```bash
cd /Users/Marx/Projects/solarscan-mx

# Launch app desde fly.toml existente (no genera uno nuevo).
fly launch --no-deploy --copy-config --name solarscan-mx-api --region qro

# Crear volumen persistente para cache PVGIS (1 GB suficiente).
fly volumes create pvgis_cache --size 1 --region qro --yes

# Deploy. Tarda ~5-8 min por GDAL.
fly deploy

# Validar
fly status
curl https://solarscan-mx-api.fly.dev/health
# {"status":"ok","service":"solarscan-mx"}
```

## Paso 2 — Frontend en Vercel

```bash
cd /Users/Marx/Projects/solarscan-mx/web

# Linkear proyecto a Vercel
vercel link --yes

# Setear env var apuntando a Fly.io
vercel env add NEXT_PUBLIC_API_BASE production
# Pegar: https://solarscan-mx-api.fly.dev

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

# Actualizar Fly.io con dominio Vercel real
fly secrets set SOLARSCAN_ALLOWED_ORIGINS="https://<vercel-domain>,https://*.vercel.app"

# Trigger redeploy backend (secrets cambian → restart automático)
fly deploy
```

Validar end-to-end:
- Abrir https://<vercel-domain>/evaluacion
- El sticky header debe llenar con kWh real (== backend responde + CORS OK)
- Si CORS falla, devtools console mostrará "blocked by CORS"

## Costos esperados

| Servicio | Plan | Costo mensual |
|---|---|---|
| Fly.io | Hobby (free $5 crédito) | $0 con scale-to-zero |
| Vercel Hobby | Free (no commercial) | $0 |

Total: **$0/mes** mientras se mantenga el uso bajo.
Si tráfico sube, Fly.io factura por máquina-hora (~$2-5/mes para 1 vm 512mb 24/7).

## CORS — bug típico

Si el experto reporta "no funciona", revisar:
1. `SOLARSCAN_ALLOWED_ORIGINS` en Fly.io contiene el dominio Vercel exacto (sin trailing slash, con `https://`).
2. Devtools → Network → request a `/v1/expert-estimate` debe tener `Origin: https://<vercel>` y response `Access-Control-Allow-Origin: https://<vercel>`.
3. Vercel hace preview deploys con dominio diferente cada push — Fly debe incluir `https://*.vercel.app` en allowed origins.

## Cache PVGIS-TMY

Cada llamada a `/estimate` o `/v1/expert-estimate` descarga TMY de PVGIS la primera vez para esa lat/lon (~3-5 segundos), luego cachea localmente en `/cache`. Fly.io monta el volumen `pvgis_cache` — el cache sobrevive a redeploys.

## Scale-to-zero

`fly.toml` está configurado con `auto_stop_machines = "stop"` y
`min_machines_running = 0`. Si no hay tráfico por 5-10 min, la máquina
se apaga (cero costo). Primera request post-stop tarda ~5-10s en
arrancar (cold start con GDAL). Para evitarlo durante demo en vivo,
temporalmente:

```bash
fly scale count 1 --region qro
```

Y al terminar:
```bash
fly scale count 0 --region qro
```

## Rollback

```bash
# Backend
fly releases                 # listar
fly releases rollback <id>   # rollback a versión anterior

# Frontend
vercel rollback <deployment-id>
```

## Recreación desde cero

Si pierdes los proyectos Fly.io/Vercel, todo el config está en el repo:
- `fly.toml` → app config + región + volume + healthcheck + concurrency
- `Dockerfile.api` → imagen API completa con GDAL
- `web/vercel.json` → framework Next.js
- `.env.example` → env vars documentadas

Solo necesitas repetir Paso 1 → 2 → 3.
