# DECISIONS — solarscan-mx

Registro cronológico de decisiones técnicas/arquitectónicas significativas.
Solo entran aquí decisiones que impactan más de un módulo o que cierran un debate.

---

## 2026-05-31 · Sync de docs `.context/` con Sprint M + N (corrección de drift)

**Contexto:** Una recuperación de contexto (`/context`) reportó como "próximos pasos" el backlog P1.2/P1.4/P2.1, que en realidad **ya estaba cerrado por Sprint M** (`31e3f9f`, 2026-05-21). Causa raíz: `STATUS.md` y `PLAN-current.md` quedaron congelados en el cierre de Sprint L (2026-05-20) y no se actualizaron tras Sprint M ni Sprint N (`2089965`).

**Decisión:** Reescribir `STATUS.md` y `PLAN-current.md` para reflejar el estado real verificado contra código y commits, no contra docs. Reescribir el blocker PV (era de 2026-04-27, pre-Sprints F–N) como **ATENUADO** en vez de ACTIVO, documentando que el bias de Tijuana fue refutado y que la API ya corre modo dual de motores.

**Pendientes reales confirmados por inspección de código:**
- `pvgis_server.py` NO devuelve `monthly_kwh` (grep vacío) → comparativa mensual entre motores aún imposible.
- Backlog P1/P2 cerrado: `MisCalculosPage.tsx` usa Dialogs shadcn, `persistence.ts` es Storage v2, `/comparar` tiene banner de IDs inválidos.

**Regla reforzada:** al cerrar un sprint, actualizar `STATUS.md`/`PLAN-current.md` en el **mismo commit** (Protocolo de Contexto v5). El mensaje de Sprint M ya advertía "STATUS.md ya documentaba estos 3 items; se actualizará en commit posterior si necesario" — ese commit nunca llegó. No diferir la actualización de contexto.

---

## 2026-05-20 · Sprint L2.5 — Fix P0 cross-audit (alcance ampliado vs mínimo P0)

**Contexto:** Cross-audit Gemini I+J+K (2026-05-19, `.context/CROSS-AUDIT-I-J-K-2026-05-19.md`) emitió veredicto NO-GO con 3 P0 (heurística MXN→kWh ficticia, localStorage PII sin TTL, voz sin consent expreso). Playwright L4 reportaba 3/3 golden paths verdes — el código funcionaba, pero NO era defendible técnica/legalmente ante BID.

**Decisión:** Ampliar L2.5 más allá de los 3 P0 mínimos para incluir 2 P1 y 2 P2 "ride-along" que tocaban los mismos archivos / dominio. Un solo commit atómico en vez de 7 sucesivos.

**Alcance final:**
- **P0.1 + P1.3 + P2.3** (voiceExtract.ts): tabla CFE 2024-2025 por tarifa (Tarifa 1/1A-1F/DAC/PDBT/GDMTH) reemplaza heurística 0.5/4.5 hardcoded; campo `kwhAmbiguous` con candidates substitutes `n>1500=anual`; PDBT + GDMTH agregados.
- **P0.2 + P2.2** (persistence.ts): TTL 30d para UUIDs (no solo draft 7d); `clearAll()` + `exportAll()` para LFPDPPP derechos; eliminado fallback `Math.random` (solo `crypto.randomUUID`).
- **P0.3** (VoiceCapture.tsx): checkbox consent expreso no pre-marcado, persistencia, revocación.
- **P1.1** (CompararPage.tsx): `winnerByRangeOverlap` con threshold Jaccard 20%; rangos solapados → tie en vez de Trophy engañoso.

**Backlog explícito (NO en L2.5):** P1.2 (Dialog shadcn para rename/delete), P1.4 (toast IDs inválidos), P2.1 (polimorfismo session ID). Razón: UX/refactor, no defendibilidad técnica/legal — no bloquean L3/L5.

**Razón del threshold 20% en winnerByRangeOverlap:** Audit sugirió "más de 20% de cruce"; usamos Jaccard (`overlap / union > 0.2`) que es la formalización estándar. Para A=[50k-80k] vs B=[60k-70k] da 33% → tie correcto.

**Razón del consent persistido vs por-sesión:** Pedir consent en cada apertura del Dialog crea fricción y empuja a "fatiga de consentimiento" (LFPDPPP recomienda lo opuesto). Persistido en `solarscan-voice-consent-v1` con opción "Olvidar mi consentimiento de voz".

**Razón del TTL 30d (no 7d, no 90d):** 30d es el balance entre minimización (LFPDPPP principio de plazo) y utilidad (un usuario puede querer comparar con un cálculo de hace 2 semanas). Si subimos a 90d damos más superficie de retención; si bajamos a 7d perdemos casos de uso reales.

**Métricas:** 113 → 164 Vitest (+51), 502 pytest sin cambio, 3/3 Playwright golden paths verdes (re-validado post-cambios). tsc --noEmit limpio.

**Cross-audit re-veredicto pendiente:** No re-ejecutamos Gemini sobre L2.5 (sería un loop ad-infinitum). El doc original queda como referencia histórica; la verificación de calidad post-L2.5 es: tests automatizados verdes + diff legible + sin nuevos warnings.

---

## 2026-05-17 · Sprint H — Map-First (paradigma + glassmorphism + progressive disclosure)

**Contexto:** 2º diagnóstico Gemini cross-audit: la app actual es "un
form con un mapa pequeño dentro"; el paradigma debería invertirse a
"un mapa con un form flotante". Observación CEO: "no veo mapa, ni
techo, ni features acordadas — hay que validar más estados".

**Decisiones:**

- **`MapFirstShell` + `MapShellContext`** en lugar de extender
  `EstimatorForm`. Razón: el mapa pasa a ser ESCENARIO (100vw/100vh
  fixed bg), no widget. Compartir `lat`/`lon`/`azimuth`/`flyTo` via
  context evita prop drilling 5 niveles y permite que el form
  flotante refleje el estado del map y viceversa.

- **`useMapShell` estricto + `useOptionalMapShell` no estricto.**
  Razón: `EstimatorForm` se usa dentro del shell (con provider)
  pero conceptualmente podría reutilizarse fuera. La variante
  opcional retorna null si no hay provider — el form funciona
  igual con la diferencia de que perdés fly-to/azimuth sync.

- **`ssr:false` en componentes que leen del contexto.** Razón: el
  Provider hidrata solo en cliente; pintar el overlay/form en SSR
  con valores default y luego rehidratar con valores reales del
  contexto disparaba React #418. `dynamic({ssr:false})` lo elimina.
  Trade-off: pequeño flash de "Cargando…" en el form inicial, pero
  el bundle home BAJÓ de 186→123 kB porque EstimatorForm dejó de
  estar en el chunk inicial.

- **Progressive disclosure por `touched` flags, no por validación.**
  Razón: lat=19.62 default ya pasa validación de bbox MX, así que
  validar "está en MX" no resuelve el problema de wall-of-fields.
  En cambio `locationTouched`/`systemTouched` se setean en cualquier
  interacción (search select, mini-map click, lat/lon edit, BG map
  click via context useEffect). Sin reducir capacidad: el power-user
  puede entrar a cualquier campo y avanzar; sin abrumar: visitor
  típico ve "Ubicación → Sistema → Consumo" como progresión clara.

- **Sparkline H4 con perfil sintético etiquetado.** Razón: backend
  hoy retorna solo `annual_kwh` agregado; el monthly distribution
  viene de un perfil PVGIS típico MX (pico mar-may, dip dic-ene).
  Etiquetado "Distribución estimada" para honestidad. TODO H+1:
  agregar `pv.monthly_kwh: float[12]` al `AnnualResult` dataclass
  + Pydantic schema + frontend types coordinados.

- **`--primary` cambia a amber-500.** Razón: el CTA principal debía
  sentirse SOLAR, no "primary genérico". Cambio en globals.css
  oklch(0.205 0 0)→oklch(0.764 0.158 70.65) afecta todos los
  buttons variant=default automáticamente. Verificado contraste
  WCAG AA con foreground blanco: 4.74:1.

- **Mantener emerald-X como status/trust accent.** Razón: emerald
  ya significa "validado / activo / éxito" en TrustCard, badges,
  step headings activos. Mezclar amber y emerald con roles
  diferenciados (amber=acción/valor solar, emerald=verificación)
  funciona como pareja semántica clara.

- **Aliases INEGI con `POPULAR_ALIASES` + `_centroid_priority()`.**
  Razón: usuarios mexicanos buscan "cancun" no "Benito Juárez";
  "ciudad juarez" debe devolver Chihuahua, no la BJ CDMX. El
  ranking municipal<state<state_fallback dentro de cada bucket
  de match resuelve el ordenamiento "juarez → Cd Juárez Chihuahua
  antes que Juárez Coahuila fallback".

---

## 2026-05-16 · Sprint F5 — UX cosméticos (SiteNav + shadcn primitives + touch 44px)

**Decisiones:**

- **SiteNav compartido** (`components/SiteNav.tsx`) en lugar de header con
  LanguageToggle ad-hoc. Razón: antes solo `/api` tenía un enlace a home
  (icono `← solarscan-mx`); `/evaluacion` no tenía vía de regreso. Ahora
  las 3 páginas comparten la misma barra con aria-current="page" en el
  enlace activo.

- **Shadcn `Select` envuelve `<select>` nativo** en lugar de portar
  `@base-ui/react/select`. Razón: cero JS adicional al bundle, teclado +
  screen reader + scroll mobile gratis del HTML nativo, Lighthouse
  a11y=100 sin trabajo extra. Trade-off conocido: no podemos estilizar
  `<option>` (limitación del navegador), aceptable para MVP.

- **Touch targets 44px en mobile vía `min-h-11 md:min-h-9`** en lugar de
  bumpear `Button.h-8` global. Razón: cambiar la altura base rompería
  layouts compactos en desktop. La regla aplica donde más importa
  (SiteNav links + Select). Para Buttons interactivos críticos en mobile,
  la guía es usar `size="lg"` (h-9) o añadir `min-h-11` explícito.

- **Bundle:** 181→184 kB (+3 kB SiteNav). Dentro de budget 190 kB.

5 tests Vitest nuevos cubren rendering, aria-current, LanguageToggle
embedded, accesibilidad de nav, y touch class. Total: 45 Vitest tests.

---

## 2026-05-17 · Sprint G — UX Overhaul completo (G1-G6)

**Origen:** diagnóstico Gemini (Fricción, Contexto, Jerarquía, Asistencia) +
observación CEO sobre mapa sin satelital y oportunidad de portar features
de `agrorentable-geosuite` (búsqueda localidades + dibujo parcelas).

**Decisiones clave:**

1. **Capa satelital sin API key:** Esri World Imagery vía ArcGIS REST
   (terms permiten uso público con atribución). Alternativa Mapbox requiere
   token. Default = satelital; usuario puede conmutar a OSM streets.

2. **Cap de zoom + maxBoundsViscosity=1.0:** el mapa NO permite arrastrar
   fuera de bbox México. minZoom=5 garantiza que México entero cabe en
   pantalla; maxZoom=19 da detalle de calle/manzana para techos. Razón:
   evita confusión geográfica y enforce el dominio MX.

3. **CSV INEGI híbrido:** no descargamos shapefile completo (~50 MB).
   Construimos `data/inegi_municipios_2024.csv` (144 KB) desde
   `cfe_divisiones_a064_2018.csv` + 42 centroides hardcoded para
   municipios populosos + fallback al centroide del estado para los
   demás. Trade-off: municipios pequeños centran en capital del estado
   y el usuario refina con click — etiqueta visible en UI.

4. **leaflet-draw lazy-loaded:** ~35 kB no van al bundle inicial (que
   tendría 220+ kB > 190 kB budget). Webpack emite chunks separados via
   `import()` dentro de `useEffect`. Solo cargan cuando el usuario activa
   "Dibujar área del techo".

5. **`@base-ui/react` evitado para Select:** mantenemos el Select shadcn
   nativo de Sprint F5 (envuelve `<select>` HTML). Razón: cero JS extra,
   accesibilidad gratis del browser, evita ~30 kB de bundle.

6. **Heurística 1 kWp = 6 m²:** documentada visiblemente como heurística.
   Panel 400Wp moderno 1.95 m² × 2.5 paneles + 22% overhead = ~6 m².
   Caveat explícito en UI: "un instalador profesional considera orientación,
   sombras y mantenimiento" — anti-precisión-falsa.

7. **Sticky preview cliente-side:** "~X kWh/año" calculado como
   `capacity × 1700 kWh/kWp/año` (yield central MX 2024-2025). Etiquetado
   "Estimación rápida" para evitar conflación con `/estimate` real.

8. **Auto-optimizar:** `tilt = round(|lat| - 5)` (regla NREL hemisferio
   norte), `azimuth = 180`. Botón ghost size=xs con icono Wand2.

**Métricas finales:** Python 477→498, Vitest 44→63, bundle 184→186 kB
(margen 4 kB), Lighthouse a11y/bp/seo 100/100/100.

**CI workflow:** añadido trigger `sprint-g-*` (estaba solo en
`sprint-c-*` / `sprint-implement-*` / `feature/*` / `pendientes-tecnicos-*`).

---

## 2026-05-16 · Sprint F4 — Gemini blind spot B parcialmente confirmado (CFE WAF)

**Hallazgo:** `app.cfe.mx` devuelve **HTTP 403** a TODO acceso programático
(probado con Python `requests` con UA browser + `Accept-Language: es-MX`, y
con `ctx_fetch_and_index`). El portal tiene WAF/bot challenge — el único
canal de scrape posible es navegador real, posiblemente autenticado.

**Implicación:** no existe forma automática de detectar drift de tarifas.
El dataset `data/cfe_tariffs_*.json` depende de re-scrape manual mensual.
Esto **NO refuta** la posibilidad de obsolescencia, sino que **confirma el
riesgo estructural**.

**Decisión:** mantener el flujo manual + instrumentar `tools/cfe_tariffs_validation.py`
con 4 capas de validación interna que SÍ se pueden automatizar:
1. **Estructura** — claves obligatorias, IVA, currency.
2. **Cobertura** — 8 categorías (1, 1A-1F, DAC) × 6 regiones DAC.
3. **Sanity** — precios en rango [0.4, 9.0] MXN/kWh, monotonía ascendente.
4. **Round-trip** — `TariffLoader.build_schedule` no falla para ninguna
   categoría × temporada.

Y un **freshness gate**: ✅ ≤30 días, 🟡 30-60 días, 🔴 >60 días desde scrape.

**Procedimiento de re-scrape manual** documentado en
`.context/CFE-TARIFFS-VALIDATION.md`. Recomendaciones de hardening futuro
(CRE/DOF PDF como mirror, alerta CI semanal en freshness, persistencia
histórica) registradas pero no ejecutadas — fuera del scope F4.

5 tests nuevos (`test_cfe_tariffs_validation.py`) cubren los 4 ejes +
detección de regresión en cada uno. Total Python tests: 477 (era 472).

---

## 2026-05-16 · Sprint F3 — Gemini blind spot A refutado (zero-loss)

**Decisión:** descartar la hipótesis de doble contabilidad de pérdidas como
causa del bias +13-33% vs PVGIS server-side, basándose en evidencia empírica
de `tools/zero_loss_comparison.py`.

**Datos (5 kWp · tilt 20° · azimut 180°):**

| Ciudad  | Bias zero-loss | Bias 15% loss | Δ atribuible a pérdidas |
|---------|---------------:|--------------:|------------------------:|
| CDMX    |        +12.51% |       +13.65% |                  +1.14% |
| Mérida  |        +13.58% |       +14.67% |                  +1.09% |
| Tijuana |        +32.86% |       +34.22% |                  +1.36% |

Si hubiera doble contabilidad, esperaríamos que el delta entre zero-loss y
15%-loss fuera de orden 10-15% (las pérdidas se aplicarían dos veces). La
diferencia de +1.1-1.4% es coherente con un loss-chain correcto.

**Implicación:** el bug es upstream — en la descomposición DNI/DHI, el AOI/IAM
physical, o el modelo de temperatura de celda del TMY local pvlib vs el motor
PVGIS server-side. Las investigaciones siguientes deberían mirar `pvlib.irradiance`
decomposition models (Erbs vs DISC vs DIRINT) y spectral correction (ahora
hard-coded `no_loss`).

**Bloqueante humano P0.3 sigue activo** — entrega al experto PV.

---

## 2026-05-16 · Sprint F2 — Resiliencia upstream + CVEs HIGH Next.js

**Decisión:** instrumentar todos los upstreams externos con tenacity.retry +
timeout=30s vía decorator `@upstream_retry("nombre")` centralizado en
`solarscan_mx.pv_calculation.upstream_resilience`. Razón: el audit-full 79/100
clasificó la ausencia de retry como issue P1 (502 inmediato si PVGIS hiccup).

**Parámetros (uniformes en los 3 upstreams):**
- `stop_after_attempt(3)` — 3 intentos máximo.
- `wait_exponential(multiplier=1, min=2, max=10)` — 2s, 4s, 8s.
- `retry_if_exception_type((ConnectionError, TimeoutError, OSError))`.
- `reraise=True` — el caller ve la excepción original tras agotar retries.

**Cobertura:**
- `pvgis_tmy.py::get_tmy` envuelto en `@upstream_retry("pvgis_tmy")`.
- `pvgis_server.py::simulate_annual_pvgis_server` envuelto en `@upstream_retry("pvgis_hourly")`.
- `osm_buildings.py::fetch_buildings` envuelto en `@upstream_retry("overpass_osm")`.

**CVEs HIGH Next.js:** bumped 15.5.15 → 15.5.18 (Middleware bypass + cache
poisoning + DoS). npm audit pasa de 6 vulnerabilities (2 HIGH) a 3 moderate
transitive vía next-intl, no resolubles sin --force.

---

## 2026-05-16 · Sprint C diferido (Vitest + i18n + PWA + Marketplace)

**Decisión:** ejecutar los 4 sprints C diferidos del Plan Estratégico en
secuencia con CI verde entre cada uno. Branch `sprint-c-diferido-2026-05-16`
desde `main` post-merge e7f2902.

**Decisiones puntuales:**

- **i18n via cookie-based locale (no URL prefix).** next-intl 4.12 con
  cookie `NEXT_LOCALE` y default ES. Razón: URLs sin `/es/` y `/en/`
  preservan SEO existente + reducen complejidad de rewrites. Trade-off
  conocido: convierte el home en ruta dinámica (`ƒ /` en build output);
  bundle subió 167→180 kB (+13 kB next-intl runtime, dentro del
  presupuesto 190 kB).

- **Meta description / manifest / icon en `<head>` JSX explícito.**
  Next.js 15 con rutas dinámicas streamea metadata via
  `AsyncMetadataOutlet` al final del body. Lighthouse SEO falló en CI
  porque parsea HTML estático y solo encuentra `link[rel="icon"]`
  hoistado al head (Next.js inline script). Fix: añadir `<head>` JSX
  con los tags clave directamente en RootLayout. `generateMetadata`
  queda solo para title + appleWebApp.

- **PWA sin Workbox.** Service Worker vanilla en `/public/sw.js` con
  estrategia cache-first assets + network-first navegación. Razón:
  evitar dependencia + 30 kB de Workbox para 3 estrategias triviales.
  `/api/*` y `/_next/data/*` NUNCA cacheados (datos frescos + LFPDPPP).
  Iconos SVG (Chrome 86+) — sin generación PNG porque el motivo solar
  es vectorial y escalable a cualquier tamaño.

- **Marketplace sin storage backend.** `QuoteComparison` usa useState
  in-memory (mismo patrón que LeadForm). Las 3 cotizaciones demo están
  etiquetadas `is_demo=true` y muestran badge "demo data" — son rangos
  anonimizados verificables del mercado MX 2025, NO inventados. Si el
  usuario añade su cotización propia y recarga, se pierde (intencional
  para el sprint C; persistencia es decisión separada del CEO con
  implicaciones LFPDPPP y schema CFDI vs marketplace).

- **Vitest 4.1 sobre Jest.** Compatibilidad con Vite/esbuild + jsdom +
  @testing-library/react. Reusar la pipeline de TypeScript de Next sin
  config babel adicional. 6 archivos test iniciales con I18nWrapper
  helper para componentes que usan `useTranslations`.

## 2026-05-15 · Pendientes Técnicos para producción (7 sprints C1-C7)

**Decisión:** ejecutar 7 sprints de hardening para producción identificados
en revisión de pendientes post-merge. Branch `pendientes-tecnicos-2026-05-15`
desde `main` post-merge 74c00cf.

**Sprints ejecutados:**
- C1: env vars centralizadas + `.env.example` raíz y web/
- C2: rate limiting con slowapi (limits por endpoint + override env var)
- C3: CORS configurable via `SOLARSCAN_ALLOWED_ORIGINS`
- C4: marker Leaflet self-hosted (sin CDN unpkg)
- C5: 3 E2E specs nuevos (LocationMap, LeadForm con/sin consent)
- C6: GitHub Actions CI con bundle gate + Lighthouse mobile gate
- C7: docker-compose validado con healthchecks + smoke test script

**Razones por sprint:**
- **C1**: los placeholders introducidos en Sprints B2-B4 no eran sostenibles
  para deployment. Centralizar en `constants.ts` permite override por entorno
  sin tocar componentes.
- **C2**: API pública sin rate limit es un riesgo (scraping, DDoS pasivo).
  slowapi in-memory cubre single-process MVP; migrar a Redis al escalar.
- **C3**: CORS hardcoded a localhost bloquearía despliegue al dominio real.
- **C4**: dependencia CDN unpkg exponía IP del usuario a tercero +
  posible single point of failure.
- **C5**: cobertura E2E ampliada de 3 a 6 specs (incluye LFPDPPP compliance
  y verifica que sin consent el form no envía).
- **C6**: gates de CI evitan regresiones de bundle size y a11y al mergear.
- **C7**: docker-compose había sido escrito en abril pero nunca validado
  end-to-end. Sprint cierra el ciclo "puedo demo'ar con `docker-compose up`".

**Trade-offs aceptados:**
- E2E NO incluido en CI por dependencia PVGIS upstream (flaky). Puede
  agregarse después como workflow scheduled o trigger manual.
- Rate limit storage en memoria — single-process. Multi-worker requiere
  Redis (`storage_uri="redis://..."`).
- Lighthouse mobile threshold 95 (no 100) porque mobile perf depende del
  hardware emulado de Lighthouse y tiene fluctuación natural ±3 puntos.

**Consecuencias:**
- 405 Python tests (era 402, +3 rate_limit) · 6 E2E specs · ruff clean.
- 1 commit limpio post-merge a `main` cuando se valide demo.
- Bundle home 167 kB (sin cambio significativo).
- Lighthouse mobile perf 97/100/100/100 mantenido.

**Referencias:** `.context/PLAN-current.md` adendum v2.

---

## 2026-05-15 · Plan Estratégico post-investigación de competencia (6 sprints A+B)

**Decisión:** ejecutar 6 sprints cerrando brechas competitivas críticas
detectadas en `.context/INVESTIGACION-COMPETENCIA-2026-05-15.md` sin
sacrificar el distintivo de honestidad (open source + fuentes citables).

**Sprints ejecutados:**
- A1: paneles + payback + rango inversión con fuentes ANES/Asolmex/GIZ/AMIF
- A2: TrustCard en home con 3 pilares (open source / fuentes / API pública)
- B1: LocationMap Leaflet click-to-bbox lazy-loaded
- B2: NPV/IRR + FinancialForm con defaults Banxico/CFE-DOF/NREL
- B3: Endpoint /lead + LeadForm LFPDPPP compliant sin storage default
- B4: Página pública /api con docs curl/JS/Python

**Razón:**
1. Investigación cubrió 10 competidores (6 MX + 4 internacionales) — el
   gap específico que ocupamos no existía en MX simultáneamente: traza-
   bilidad + XML CFDI + API pública + detección techos + honestidad.
2. CEO autorizó modo autónomo "para producto de alta calidad final".
3. Loop de verificación entre sprints: pytest + build + e2e + ruff + audit
   mini + cross-audit interno Gemini-sustituto.

**Datos invented prohibidos:**
- Rango MXN/kWp: ANES/Asolmex/GIZ/AMIF (2020) + benchmarks públicos 2025.
- Tasa de descuento: Banxico CETES 28d.
- Inflación CFE: DOF acuerdos CRE 2018-2025.
- Degradación panel: NREL Jordan & Kurtz 2012.
- Panel default 550 Wp: Tier-1 mono 2025 mercado MX (Jinko/Trina/JA/Canadian).

**Consecuencias:**
- 402 Python tests (era 257 baseline /sprint-implement, +145 acumulado).
- 3 E2E specs (era 2, +1 para /api page).
- Lighthouse desktop 100/100/100/100, mobile 97/100/100/100 (> target 95).
- Bundle home 164→167 kB (Leaflet+forms lazy-loaded para evitar regresión).
- Audit Score 94/100 mantenido (sin regresiones).
- 6 brechas cerradas vs investigación.

**Trade-offs aceptados:**
- /lead endpoint sin storage por default es deliberadamente "menos útil"
  para el operador que un lead-gen tradicional. Trade-off por compliance
  LFPDPPP estricta + distintivo de honestidad.
- Marker Leaflet vía CDN unpkg (24 KB) — alternativa a auto-host de PNGs.

**Referencias:**
- `.context/PLAN-ESTRATEGICO-2026-05-15.md`
- `.context/INVESTIGACION-COMPETENCIA-2026-05-15.md`
- `docs/lighthouse-2026-05-15-final-summary.json`

---

## 2026-05-08 · Pivote ingesta a XML CFDI local (sin LLM)

**Decisión:** eliminar dependencia de Anthropic API en el extractor de recibos.
Cambiar a parseo local del XML CFDI con `xml.etree` (stdlib).

**Razón:**
1. Regla del CEO "ninguna API de pago como dependencia operativa".
2. Validación con XMLs reales (3 cuentas Nicolás Romero) demostró que el XML
   expone TODOS los campos que necesitamos (Dias, ESTIMACION, TarifaSICOM,
   Total con centavos, ConsumoDiario, RPU, dirección) más limpios que el PDF.
3. Costo $0, latencia <10 ms vs ~3 s del LLM, 100 % reproducible en tests.

**Consecuencias:**
- Frontend `ReceiptUploader.tsx` se reescribe para multi-file XML.
- `claude_client.py`, `prompts.py`, dep `anthropic` se eliminan.
- Endpoint `/ingest/cfe-receipt` reemplazado por `/ingest/cfe-xml`.
- El usuario ahora debe descargar XML desde app.cfe.mx Mi Espacio (1 click por
  bimestre) en vez de fotografiar el recibo. Trade-off UX aceptado.

**Referencias:** PLAN-current.md P0.1; XMLs validados en `/tmp/cfe-validate/`.

---

## 2026-05-08 · Filtros en `derive_annual_kwh` (no sumar bimestres no comparables)

**Decisión:** filtrar bimestres con `is_estimated=True` o `days_in_period`
fuera de [55, 65] al calcular kWh anual estimado. No sumar ciegos los 6.

**Razón:** validación con 3 cuentas reales mostró que TODAS tienen 1-2
bimestres acumulados (>120 días) y 1-2 estimados (no medidos). Sumar ciego
sobreestima 30-50 %. Caso C1: suma cruda 437.81 vs filtrado 256.56 (–41 %).

**Reglas:**
- ≥4 limpios → high
- 3 limpios → medium
- 1-2 limpios → low
- 0 limpios pero hay kwh → fallback promedio crudo, low
- 0 kwh → None, low

**Referencias:** `src/solarscan_mx/ingestion/schemas.py::derive_annual_kwh`.

---

## 2026-05-08 · Motor PV queda en BLOCKER humano (no se cierra esta sesión)

**Decisión:** P0.3 (sesgo +13–33 % pvlib local vs PVGIS server-side) NO se
intenta resolver con Claude. Activado protocolo "pause for human expert".

**Razón:** memoria global del usuario marca sesgo modelístico >10 % fuera de
expertise como pausa obligatoria. La calibración pvlib es física fotovoltaica
aplicada; un experto humano lo cierra mejor.

**Estado entretanto:** API sigue usando `pvwatts_chain.py` (local). Disclaimer
en respuestas pendiente. Documento de diagnóstico ya redactado en
`.context/REVISION-MODELOS-PV.md`.

**Quien desbloquea:** experto PV designado por Marx + entrega de diagnóstico.

---

## 2026-05-08 · Cache Overpass: bbox normalizado a 4 decimales (~11 m)

**Decisión:** la clave de cache de respuestas Overpass se construye redondeando
las 4 coordenadas del bbox a 4 decimales (≈11 m precisión a esta latitud).
TTL 7 días, almacenado como JSON en `~/.cache/solarscan-mx/overpass/`.

**Razón:** Gemini detectó (gap a) que cache por bbox flotante puro fragmenta
hits por jitter de coordenadas (`-99.000001` vs `-99.000002` darían claves
distintas). 4 decimales colapsa jitter sub-métrico y sigue siendo único para
bboxes legítimamente distintos. Considerado H3/S2 Cells y descartado por
over-engineering para MVP.

**Verificación:** test `test_jittered_bbox_hits_same_cache` con dos bboxes
que difieren <0.0001° prueba que ambos van al mismo archivo.

**Referencias:** `src/solarscan_mx/detection/cache.py`, Sprint 2A.

---

## 2026-05-08 · Política retención XMLs: zero disk writes verificable

**Decisión:** los XMLs CFDI procesados por `/ingest/cfe-xml` no tocan disco
en ningún momento. El test `test_ingest_xml_writes_nothing_to_disk` parchea
`builtins.open` y `Path.write_*` con detector de modos de escritura para
demostrarlo empíricamente.

**Razón:** Gemini (gap c) marcó la promesa "no se almacena" como subjetiva
sin tests. Ahora es verificable en CI.

**Trade-off aceptado:** se permite escritura en `/tmp` y `/var/folders/`
(uploads temporales del SDK FastAPI/Starlette gestionados fuera de nuestro
código). El criterio es: **nuestro código** no persiste nada propio.

**Referencias:** `tests/integration/test_privacy_retention.py`, Sprint 2B.

---

## 2026-05-08 · Mapeo municipios CFE: scope reducido a 5 estados piloto

**Decisión:** P1.1 ya no intenta mapear los 2,469 municipios MX. Cubrirá 5
estados piloto (CDMX, Edomex, Yucatán, Sonora, NL) más una heurística de
temperatura como fallback. Los 2,469 completos van a P3.5.

**Razón:**
1. El pivote XML (P0.1) entrega `tariff_category` directamente del XML
   (campo `TarifaSICOM`), por lo que el mapeo solo es fallback para usuarios
   sin XML.
2. Parsear el PDF DOF para 2,469 municipios en 1 día es irreal.
3. Los 5 estados piloto cubren ≥60 % de la población mexicana — suficiente
   para MVP defendible.

**Referencias:** BLOCKERS.md "Datos CFE oficiales"; PLAN-current.md P1.1.

---

## 2026-05-15 · Sprint 5A REWRITE con A/064 verificado (revertido extrapolación)

**Decisión:** revertir el CSV original de Sprint 5A (que asignaba categorías
1/1A–1F a 73 municipios) y cargar SÓLO datos verificables contra el Anexo
Único del Acuerdo CRE A/064/2018.

**Razón:**
1. El CEO ordenó: "no quiero datos inventados de ningún tipo. No se trata de
   quedar bien sino de hacer las cosas bien".
2. Auditoría del CSV original encontró que 66 de 73 asignaciones eran
   extrapolaciones mías (zona templada / cálida) sin verificación textual.
3. Al recibir el PDF del A/064, descubrí dos hallazgos:
   - El A/064 reorganiza el suministro en **17 divisiones tarifarias
     geográficas**, no en categorías térmicas 1A–1F.
   - El A/064 NO trae mapeo municipio → 1A–1F (vive en acuerdos previos
     que aún no integramos).

**Acción:**
- Borrar `data/cfe_zona_tarifaria_municipios_v1.csv` (extrapolado).
- Crear `data/cfe_divisiones_a064_2018.csv` (230 filas verificadas).
- Reescribir `municipio_lookup.py` con `TariffDivision` (datos del A/064)
  separado de `TariffCategory` 1A–1F (heurística temperatura, regla CFE).
- Crear `scripts/extract_a064_divisions.py` para regenerar el CSV desde
  el PDF; cada bloque referencia su rango de líneas para verificación.
- 62 tests, todos verificables contra el texto del PDF.
- OCR-fix documentado: "Útil" → "Átil" (Sonora — error de pdftotext).

**Consecuencia:**
- Para asignar 1A–1F a un usuario sin XML, la app le pide la categoría o
  usa `infer_by_temperature(temp_min_verano_c)` con la regla CFE oficial.
- Pendiente: localizar acuerdo de transición (probable A/058/2018) con el
  mapeo histórico 1A–1F por municipio.

**Principio reforzado:** ante duda sobre la fuente de un dato, NUNCA
cargarlo. Reportar vacío y dejar al usuario completar manualmente. Mejor
una matriz parcial pero correcta que una grande con asignaciones dudosas.

**Referencias:** PDF Anexo Único A/064/2018 (DOF 28-dic-2018); commit del
rewrite; `HANDOFF-economics.md`.

---

## 2026-05-15 · Sprint 4 (Playwright E2E) — APIs reales, sin mocks

**Decisión:** el test E2E debe arrancar uvicorn real + next dev real y
hacer requests contra PVGIS/Overpass online. No inyectar stubs ni
`SOLARSCAN_DEMO_MODE`.

**Razón:** un primer plan para Sprint 4 incluía `demo_mocks.py` que
devolvía números fijos (annual_kwh=8000, polígonos=30) para que el E2E
pudiera correr offline. Esos números aparecerían en pantalla durante el
test y son inventados; viola la regla de "no datos inventados aunque sean
para test".

**Trade-off:** corrida más lenta (~30s), depende de internet, puede
ser flaky en CI. Aceptable como test "live" opcional fuera del pipeline
obligatorio. Si CI lo necesita determinista, se evaluarán fixtures con
respuestas REALES capturadas y versionadas (no inventadas).

**Estado:** Sprint 4 pausado, pending. Se retomará después de cerrar 5A v2.

**Referencias:** PLAN-current.md P0.2; SPRINTS-pending.md Sprint 4.


---

## DEC-2026-05-17-K3 — Voice MVP: regex over Web Speech API, no LLM

**Decisión:** Sprint K3 voice input usa **regex en el cliente** sobre la
transcripción del Web Speech API nativo del browser. **No** mandamos audio
ni transcripción a un backend LLM en el MVP.

**Razón:**
1. Latencia: regex es síncrono, LLM API ~500-1500ms con red mexicana lenta.
2. Privacidad: transcripción nunca sale del browser (Chrome la manda a
   Google STT, pero nosotros no la guardamos ni reenviamos).
3. Costo: $0/request vs ~$0.002-0.01/request con LLM. Para MVP con tráfico
   incierto, no podemos justificar un servicio backend nuevo.
4. Cobertura del problema: las 5 señales que necesitamos (kWh, MXN, m²,
   tarifa CFE, contexto temporal mensual/anual/bimestral) caben en regex
   con buena recall en frases naturales del usuario MX.

**Trade-off:** Pierde robustez en frases complejas o muy informales
("o sea, pago como diez mil al mes pero a veces baja"). Aceptable porque
el flujo voice tiene un paso de revisión visual antes de aplicar al form
(el usuario ve qué detectamos y puede descartar).

**Estado:** implementado, 10 tests pasando, integrado al EstimatorForm
junto al "Usar mi recibo CFE" como segunda opción de fast-track.

**Referencias:** `web/src/lib/voiceExtract.ts`, `web/src/components/VoiceCapture.tsx`,
PLAN-current.md Sprint K3, HANDOFF-frontend.md futura iteración LLM.
