# DEPLOY — solarscan-mx

**Última actualización:** 2026-05-16 (LIVE)
**Stack de deploy:**
- Backend (FastAPI + pvlib) → **Hugging Face Spaces** (Docker free)
- Frontend (Next.js 15) → **Vercel** (Hobby free)
- Cache PVGIS-TMY: ephemeral en `/tmp/pvgis_cache` (se borra en redeploys)

## URLs en producción

| Servicio | URL |
|---|---|
| Frontend | https://solarscan-mx.vercel.app |
| /evaluacion | https://solarscan-mx.vercel.app/evaluacion |
| Backend Swagger | https://Marxito-solarscan-mx-api.hf.space/docs |
| Backend health | https://Marxito-solarscan-mx-api.hf.space/health |

**Estado actual: ✅ LIVE end-to-end, CORS OK.**

**Historia de host (todas requerían tarjeta excepto la última):**
- Railway: trial expirado, exige Hobby ($5/mes) con tarjeta.
- Fly.io: descartado, requiere tarjeta desde el primer recurso (sin free real desde 2024).
- Koyeb: cambió a Pro ($30/mes) con tarjeta para signups nuevos.
- **Hugging Face Spaces (actual):** Docker free 2 CPU / 16 GB RAM, no duerme, sin tarjeta. URL persistente `*.hf.space`. Cache PVGIS es ephemeral (redeploys borran).

## Pre-requisitos

- CLIs instaladas: `koyeb` (5.10+), `vercel` (50.x+), `gh`.
- Cuentas activas en Koyeb (github.com OAuth recomendado) y Vercel.
- `koyeb login` y `vercel login` previamente hechos.

## Paso 1 — Backend en Koyeb

```bash
cd /Users/Marx/Projects/solarscan-mx

# Crear app desde manifest.
koyeb app init solarscan-mx --file koyeb.yaml

# Validar deploy — tarda ~6-10 min (GDAL infla el build).
koyeb service logs solarscan-mx/api --follow

# Cuando el log muestre "Uvicorn running on http://0.0.0.0:8000":
koyeb service get solarscan-mx/api -o json | jq -r '.public_domain // .domains[0].name'
# → solarscan-mx-<random>.koyeb.app

# Validar
curl https://<koyeb-domain>/health
# {"status":"ok","service":"solarscan-mx"}
```

## Paso 2 — Frontend en Vercel

```bash
cd /Users/Marx/Projects/solarscan-mx/web

# Linkear proyecto
vercel link --yes

# Setear env var apuntando a Koyeb
vercel env add NEXT_PUBLIC_API_BASE production
# Pegar: https://<koyeb-domain>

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

# Editar koyeb.yaml: cambiar SOLARSCAN_ALLOWED_ORIGINS al dominio Vercel real.
# Luego:
koyeb service update solarscan-mx/api --file koyeb.yaml

# O via CLI directa:
koyeb service update solarscan-mx/api \
  --env SOLARSCAN_ALLOWED_ORIGINS=https://<vercel-domain>,https://*.vercel.app
```

Validar end-to-end:
- Abrir https://<vercel-domain>/evaluacion
- El sticky header debe llenar con kWh real (== backend responde + CORS OK)
- Si CORS falla, devtools console mostrará "blocked by CORS"

## Costos esperados

| Servicio | Plan | Costo mensual |
|---|---|---|
| Koyeb | Hobby Starter (free) | $0 |
| Vercel | Hobby (free) | $0 |

Total: **$0/mes**. Sin tarjeta requerida.

Si el tráfico sube y necesitas más recursos: Koyeb "Starter" $2/mes nano.

## CORS — bug típico

Si el experto reporta "no funciona", revisar:
1. `SOLARSCAN_ALLOWED_ORIGINS` en Koyeb contiene el dominio Vercel exacto (sin trailing slash, con `https://`).
2. Devtools → Network → request a `/v1/expert-estimate` debe tener `Origin: https://<vercel>` y response `Access-Control-Allow-Origin: https://<vercel>`.
3. Vercel hace preview deploys con dominio diferente cada push — Koyeb debe incluir `https://*.vercel.app` en allowed origins.

## Cache PVGIS-TMY

Cada llamada a `/estimate` o `/v1/expert-estimate` descarga TMY de PVGIS la primera vez (~3-5 s), luego cachea en `/cache`. **Importante en Koyeb free**: el disco es efímero — al hacer redeploy o cuando la VM se reinicia, el cache se borra. Aceptable para demo; producción real necesitaría Postgres/S3 para cache persistente.

## Scale-to-zero

`koyeb.yaml` tiene `scalings.min = 0` → la máquina se apaga tras ~5 min sin tráfico. Primera request post-stop tarda ~10-30 s (cold start con GDAL).

Para evitarlo durante demo en vivo:
```bash
koyeb service update solarscan-mx/api --min-scale 1
```

Y al terminar:
```bash
koyeb service update solarscan-mx/api --min-scale 0
```

## Rollback

```bash
# Backend
koyeb deployment list --service solarscan-mx/api
koyeb service redeploy solarscan-mx/api --deployment <id-anterior>

# Frontend
vercel rollback <deployment-id>
```

## Recreación desde cero

Si pierdes los proyectos Koyeb/Vercel, todo el config está en el repo:
- `koyeb.yaml` → app config completo
- `Dockerfile.api` → imagen API completa con GDAL
- `web/vercel.json` → framework Next.js
- `.env.example` → env vars documentadas

Solo necesitas repetir Paso 1 → 2 → 3.
