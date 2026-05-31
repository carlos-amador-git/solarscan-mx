# DEPLOY — solarscan-mx

**Última actualización:** 2026-05-20 (post-Sprint L5)
**Stack de deploy:**
- Backend (FastAPI + pvlib) → **Hugging Face Spaces** (Docker free, repo separado)
- Frontend (Next.js 15) → **Vercel** (Hobby free, repo principal vía `web/`)
- Cache PVGIS-TMY: ephemeral en `/tmp/pvgis_cache` (se borra en redeploys)

## URLs en producción

| Servicio | URL | Smoke |
|---|---|---|
| Frontend `/` | https://solarscan-mx.vercel.app | 200 |
| Frontend `/mis-calculos` | https://solarscan-mx.vercel.app/mis-calculos | 200 |
| Frontend `/comparar` | https://solarscan-mx.vercel.app/comparar | 200 |
| Frontend `/api` | https://solarscan-mx.vercel.app/api | 200 |
| Frontend `/evaluacion` | https://solarscan-mx.vercel.app/evaluacion | 200 |
| Backend `/health` | https://Marxito-solarscan-mx-api.hf.space/health | 200 |
| Backend `/docs` (Swagger) | https://Marxito-solarscan-mx-api.hf.space/docs | 200 |
| Backend `/estimate` | POST con lat/lon/capacity → 200 + `pv.monthly_kwh: list[12]` | LIVE |

**Estado actual: ✅ LIVE end-to-end, CORS OK, L3 monthly_kwh real activo.**

## Último deploy

| Item | Valor |
|---|---|
| Frontend commit | `1021c7f` (Sprint L2.5.1 — Fix Gemini re-audit conditions) |
| Backend commit (HF Space) | `0a092e9` ("Sync CORS allow_origin_regex anclado", 2026-05-31) |
| Vercel deployment | `solarscan-9wn0m4ccp-marxs-projects-bb530f2b.vercel.app` (aliased a `solarscan-mx.vercel.app`) |
| Fecha | 2026-05-20 |
| Build time backend | ~6-10 min (Dockerfile con GDAL) |
| Build time frontend | ~1 min |

> **Nota CORS (2026-05-31):** el **edge/proxy de HF Spaces echoea TODOS los orígenes** con `access-control-allow-credentials: true` en `*.hf.space`, **independiente del `CORSMiddleware` de la app**. Es decir: el allowlist/regex de `main.py` NO gobierna el CORS de prod HF (sí gobernaría un self-host). Verificado: `evil.example.com` recibe ACAO en prod. Riesgo bajo aquí (API pública sin auth ni cookies → nada que robar cross-origin), pero tenerlo presente. El `allow_origin_regex` (anclado `^...$`) queda como defensa/self-hosting.

## Repos / remotes

- **Repo principal (frontend + backend source):** https://github.com/MarxCha/solarscan-mx (`origin`)
- **Repo backend HF Space:** https://huggingface.co/spaces/Marxito/solarscan-mx-api (separado — sin remote en repo principal; deploy manual via clone + sync)

## Procedimiento backend (HF Spaces)

HF Spaces requiere estructura específica al root (`Dockerfile`, `README.md` con frontmatter `sdk: docker`, `app_port`). El repo principal tiene `Dockerfile.api` y `README.md` distinto, así que el HF Space vive en su propio repo y se sincroniza manualmente.

```bash
# 1. Clonar el HF Space (si no tienes copia local)
git clone https://huggingface.co/spaces/Marxito/solarscan-mx-api /tmp/hf-space-clone

# 2. Sincronizar src/ y pyproject.toml desde el repo principal
rsync -av --delete /Users/Marx/Projects/solarscan-mx/src/ /tmp/hf-space-clone/src/
cp /Users/Marx/Projects/solarscan-mx/pyproject.toml /tmp/hf-space-clone/pyproject.toml

# 3. Limpiar artefactos
find /tmp/hf-space-clone/src -name __pycache__ -type d -exec rm -rf {} +

# 4. Commit en el clon
cd /tmp/hf-space-clone
git -c user.email=marx_chavez@yahoo.com -c user.name=MarxCha commit -am "Sync <descripción del bump>"

# 5. Push con token (NUNCA hardcoded en repo)
umask 077 && printf '%s' '<TOKEN_HF>' > /tmp/.hf_tok_solarscan
git push "https://Marxito:$(cat /tmp/.hf_tok_solarscan)@huggingface.co/spaces/Marxito/solarscan-mx-api" main
rm /tmp/.hf_tok_solarscan

# 6. Verificar build (HF dashboard) y smoke test
curl https://Marxito-solarscan-mx-api.hf.space/health
# {"status":"ok","service":"solarscan-mx"}
```

## Procedimiento frontend (Vercel)

```bash
cd /Users/Marx/Projects/solarscan-mx/web
vercel deploy --prod --yes
# → https://solarscan-mx.vercel.app
```

`web/.vercel/` ya tiene el linkeo del proyecto guardado.

## Variables de entorno

Frontend (Vercel UI):
- `NEXT_PUBLIC_API_BASE=https://Marxito-solarscan-mx-api.hf.space`
- `NEXT_PUBLIC_PRIVACY_URL` (opcional, default es `${API_BASE}/legal/aviso-privacidad`)

Backend (HF Space UI):
- `SOLARSCAN_ALLOWED_ORIGINS=https://solarscan-mx.vercel.app,https://*.vercel.app`
- `SOLARSCAN_CACHE_DIR=/tmp/pvgis_cache` (también está en Dockerfile)

## Smoke test post-deploy (script)

```bash
for path in / /mis-calculos /comparar /api /evaluacion; do
  printf '%s → ' "$path"
  curl -sIo /dev/null -w '%{http_code}\n' "https://solarscan-mx.vercel.app$path"
done
curl -s https://Marxito-solarscan-mx-api.hf.space/health
# Verificación L3: pv.monthly_kwh debe ser list[12]
curl -sX POST https://Marxito-solarscan-mx-api.hf.space/estimate \
  -H 'Content-Type: application/json' \
  -d '{"lat":19.43,"lon":-99.13,"capacity_kw":5.0,"tilt_deg":20,"azimuth_deg":180}' \
  | python3 -c 'import json,sys; d=json.load(sys.stdin); print(d["pv"]["monthly_kwh"])'
```

## Costos

| Servicio | Plan | Costo mensual |
|---|---|---|
| Hugging Face Spaces | Docker free (2 CPU / 16 GB RAM) | $0 |
| Vercel | Hobby (free) | $0 |

Total: **$0/mes** sin tarjeta.

## CORS — debugging

Si frontend reporta "blocked by CORS":
1. Verificar `SOLARSCAN_ALLOWED_ORIGINS` en HF Space env vars (UI dashboard).
2. Debe incluir el dominio Vercel exacto + `https://*.vercel.app` (para preview deployments).
3. Devtools → Network → request a backend debe tener `Access-Control-Allow-Origin` matching el `Origin` del request.

## Cache PVGIS-TMY

`/estimate` y `/v1/expert-estimate` descargan TMY de PVGIS la primera vez por coordenada (~3-5 s), luego cachean en `/tmp/pvgis_cache`. Disco HF es efímero → redeploys borran cache. Aceptable para demo; producción real necesitaría Postgres/S3 para cache persistente.

## Rollback

```bash
# Frontend
vercel rollback <deployment-id-anterior>

# Backend (HF Spaces)
cd /tmp/hf-space-clone
git log --oneline -5  # encontrar commit anterior
git reset --hard <hash-anterior>
git push --force "https://Marxito:$(cat /tmp/.hf_tok_solarscan)@huggingface.co/spaces/Marxito/solarscan-mx-api" main
```

## Recreación desde cero

Si pierdes el HF Space:
1. Crear nuevo Space en https://huggingface.co/new-space con SDK Docker.
2. Clonar el Space recién creado.
3. Copiar Dockerfile + README.md (con frontmatter) + REPO_README.md + pyproject.toml + src/ + data/ desde clone histórico o reconstruir.
4. Push inicial.

Si pierdes Vercel:
1. `vercel link --yes` en `web/`.
2. Re-set env vars (`vercel env add NEXT_PUBLIC_API_BASE production`).
3. `vercel --prod`.

## Historia de host

- Railway: trial expirado, exige Hobby ($5/mes) con tarjeta.
- Fly.io: descartado, requiere tarjeta desde el primer recurso.
- Koyeb: cambió a Pro ($30/mes) con tarjeta para signups nuevos.
- **Hugging Face Spaces (actual):** Docker free 2 CPU / 16 GB RAM, no duerme, sin tarjeta. URL persistente `*.hf.space`. Cache PVGIS ephemeral.
