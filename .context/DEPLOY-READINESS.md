# Deploy Readiness — solarscan-mx (para Carlos / Coolify)

Patrón tomado de `renta-saas/.context/DEPLOY-READINESS.md`. Adaptado al stack
de solarscan: **FastAPI (pvlib) + Next.js 15**, sin DB propia, sin Clerk.
Coolify clona de GitHub (`github.com/MarxCha/solarscan-mx`), build limpio.

---

## Arquitectura de deploy
Dos recursos Dockerfile independientes en Coolify (como renta Opción A):

| Recurso | Dockerfile | Puerto | Dominio sugerido |
|---|---|---|---|
| **API** (FastAPI + pvlib) | `Dockerfile.api` (context raíz `.`) | 8000 | `api.solarscan.mx` |
| **Web** (Next.js 15 standalone) | `web/Dockerfile` (context `web/`) | 3000 | `solarscan.mx` |

> El backend NO va en Vercel: es un servicio persistente (pvlib + cache PVGIS).

---

## API — variables de entorno (runtime, Coolify)
| Variable | Valor | Notas |
|---|---|---|
| `PORT` | `8000` | Coolify lo inyecta; el CMD respeta `${PORT}`. |
| `SOLARSCAN_ALLOWED_ORIGINS` | `https://solarscan.mx,https://www.solarscan.mx` | **CRÍTICO — ver §Cross-config.** Coma-separado, sin espacios, EXACTO el dominio del web. |
| `SOLARSCAN_ALLOWED_ORIGIN_REGEX` | _(opcional)_ | Para previews; por defecto cubre `*.vercel.app` del proyecto. |
| `SOLARSCAN_CACHE_DIR` | `/cache` | Volumen persistente para cache PVGIS (montar en Coolify). |
| `SOLARSCAN_RATE_LIMIT_ESTIMATE` | `20/minute` | Default conservador; override si necesario. |

**Datos:** `data/` (tarifas CFE + 296k localidades INEGI, 16 MB) se copia DENTRO
de la imagen (`COPY data/ ./data/` en `Dockerfile.api`). No requiere volumen.

**Cache PVGIS:** montar un volumen persistente en `/cache` para no re-descargar
TMY en cada redeploy (opcional pero recomendado).

---

## Web — Next.js (Coolify, build context `web/`)
**Build Arg (NO runtime env — se hornea en el bundle):**
| Build Arg | Valor |
|---|---|
| `NEXT_PUBLIC_API_BASE` | `https://api.solarscan.mx` |
| `NEXT_PUBLIC_PRIVACY_NOTICE_VERSION` | `2026-05-08` |

> ⚠️ `NEXT_PUBLIC_*` se hornean en build. Si cambia el dominio de la API,
> hay que **rebuild** del web (no basta cambiar runtime env).
> ✅ `web/Dockerfile` YA declara `ARG NEXT_PUBLIC_API_BASE` +
> `ARG NEXT_PUBLIC_PRIVACY_NOTICE_VERSION` antes de `npm run build`.

---

## Cross-config (los que más rompen — lección de renta)
1. **CORS (#1 que rompe):** `SOLARSCAN_ALLOWED_ORIGINS` (API) debe ser EXACTO el
   dominio del web. Si no coincide → la web carga pero toda llamada a `/estimate`
   y `/v1/geo/search` da CORS error → "la app no funciona".
2. **NEXT_PUBLIC en build:** si cambias el dominio de la API, rebuild del web.
3. **Healthchecks:** API `GET /health` → `{"status":"ok"}`. Web `GET /`.

---

## Pre-flight checklist (marcar antes del deploy)
- [ ] `SOLARSCAN_ALLOWED_ORIGINS` = dominio EXACTO del web en Coolify (API).
- [ ] `NEXT_PUBLIC_API_BASE` = dominio de la API, seteado como **build arg** del web.
- [x] `web/Dockerfile` acepta el build arg `NEXT_PUBLIC_API_BASE` (arreglado 2026-06-01).
- [ ] Volumen `/cache` montado en la API (cache PVGIS persistente).
- [ ] Build de la API pasa en limpio (sin cache) — verificado con `fiona>=1.10`.
- [ ] `GET /health` responde 200 tras el deploy.
- [ ] `GET /v1/geo/search?q=Tepoztlan` devuelve localidades (confirma que `data/` entró).
- [ ] `POST /estimate` con lat/lon CDMX devuelve `pv.annual_kwh > 0`.
- [ ] La web carga y una búsqueda de ubicación muestra resultados (CORS ok).

---

## Lo que YA está verde
- `Dockerfile.api`, `web/Dockerfile`, `docker-compose.yml` existen y versionados en GH.
- `data/` (incl. 296k localidades) versionado en GH (sin LFS, 16 MB).
- `web/Dockerfile` usa Next standalone (`output: "standalone"`).
- Build limpio de la API arreglado (`fiona>=1.10` con wheels — antes fallaba
  compilando contra GDAL nuevo).

## Pendientes / riesgos conocidos
- **Coolify DEBE pasar el build arg** `NEXT_PUBLIC_API_BASE` al web (el Dockerfile
  ya lo acepta). Si Carlos no lo configura en la sección Build Args → el web
  apuntaría a `localhost:8000` y romperían las llamadas.
- **Endpoint `/detect`** (osmnx/fiona) depende de Overpass externo; si Coolify
  bloquea outbound, `/detect` falla pero `/estimate` y `/geo` siguen.

## Fixes aplicados para Coolify (2026-06-01)
- `Dockerfile.api`: `COPY data/ ./data/` — sin esto, localidades/CFE fallaban.
- `pyproject.toml`: `fiona>=1.10` (wheels) — el pin `<1.10` rompía el build
  limpio compilando contra GDAL nuevo.
- `web/Dockerfile`: `ARG NEXT_PUBLIC_API_BASE` + `ENV` antes del build.
