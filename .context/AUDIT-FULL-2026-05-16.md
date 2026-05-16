# AUDIT-FULL — solarscan-mx — 2026-05-16

**Tipo:** Auditoría integral paralelizada (8 agentes simultáneos + cross-audit Gemini).
**Branch:** main (commit `56a5ac3` post-deploy LIVE).
**Predecesores:** `AUDIT-FULL-2026-05-15.md` (post-merge sprint-implement).

---

## TL;DR Ejecutivo

| Métrica | Valor |
|---|---|
| **Score global ponderado** | **79/100** |
| **Score Gemini ajustado por dominio** | **~65/100** (Gemini sostiene que 79 sobreestima la madurez PV) |
| **Auditorías corridas** | 8/8 (smoke + funcional + seguridad + calidad + UX + responsive + hardening IA + a11y) |
| **Issues críticos bloqueantes** | 3 (hourly_data ceros, losses_frac dead field, bias Tijuana) |
| **Issues HIGH no-bloqueantes** | 4 (CVEs Next/Hono, sin timeout PVGIS, dark mode roto, touch targets <44px) |
| **Punto ciego mayor (Gemini)** | Posible doble contabilidad de pérdidas (PVGIS-TMY ya las contiene) |

**Veredicto:** El producto está **deployable** y funciona end-to-end. Pero el modelo PV NO está listo para que un experto lo defienda hasta cerrar los 3 issues bloqueantes — específicamente issue #1 (envenenamiento de datos con arrays de ceros) rompería la confianza del experto en la primera sesión.

---

## Score por auditoría

| # | Auditoría | Score | Peso | Aporte ponderado |
|---|---|---:|---:|---:|
| 1 | Smoke Test | 100 | 10% | 10.0 |
| 2 | Funcional E2E | 73 | 20% | 14.6 |
| 3 | Seguridad | 89 | 20% | 17.8 |
| 4 | Calidad de código | 78 | 15% | 11.7 |
| 5 | Diseño UX/UI | 60 | 10% | 6.0 |
| 6 | Responsive | 69 | 10% | 6.9 |
| 7 | Hardening IA/datos | 76 | 10% | 7.6 |
| 8 | Accessibility | 87 | 5% | 4.4 |
| | **GLOBAL** | | | **79.0** |

vs auditoría 2026-05-15 (AUDIT-FULL anterior): 94 → 79 (-15). Bajada explicada por:
- Nueva auditoría UX/UI (60) detectó shortcuts no analizados antes.
- Responsive (69) midió touch targets explícitamente.
- Funcional (73) destapó issues bloqueantes en `/v1/expert-estimate` que antes no existía.

---

## Top 10 issues con priorización Gemini

### 🔴 Bloqueantes (atacar primero)

**#1 — `hourly_data` retorna 8760 ceros (BLOQUEANTE ABSOLUTO según Gemini)**
- **Archivo:** `src/solarscan_mx/api/main.py:401-403`.
- **Síntoma:** cliente pide `include_hourly=true` → recibe `poa_w_m2=[0.0]*8760` y `ac_kw=[0.0]*8760` sin advertencia.
- **Impacto:** envenenamiento de datos. El experto PV (P0.3) usaría exactamente ese campo para diagnosticar el bias Tijuana → pierde horas analizando ceros → pérdida de confianza absoluta.
- **Fix:** retornar `hourly_data=None` cuando no se puede generar realmente; o HTTP 501. **Nunca arrays sintéticos.**
- **Tiempo:** 15 min.

**#2 — `losses_frac` es campo muerto en `SystemSpec`**
- **Archivo:** `src/solarscan_mx/pv_calculation/pvwatts_chain.py:28-40`.
- **Síntoma:** `losses_frac=0.14` se valida en `__post_init__` pero NUNCA se pasa a `PVSystem`. Solo `losses_parameters` dict (~15%) actúa.
- **Impacto:** confunde al experto que intenta entender el modelo. Contribuye a ~1% del gap vs PVGIS (que recibe `loss=14`).
- **Fix:** o eliminar el campo, o pasarlo realmente al sistema. Documentar la decisión en code comment.
- **Tiempo:** 20 min.

**#3 — Bias +30-34% Tijuana sin diagnóstico**
- **Archivo:** `pvwatts_chain.py` + `.context/TIJUANA-GAP-INVESTIGATION.md`.
- **Síntoma:** hipótesis simples (transposition, temp model) ya refutadas empíricamente.
- **Estado:** bloqueante humano P0.3 — espera al experto. La página `/evaluacion` ya está construida para él.
- **Acción Claude:** ninguna hasta que experto reporte. La página actual con issues #1 y #2 corregidos es suficiente para empezar.

### 🟠 HIGH (atacar después de bloqueantes)

**#4 — Sin timeout/retry en PVGIS y Overpass**
- **Archivo:** `pvgis_tmy.py:52`, `pvgis_server.py:46`, `osm_buildings.py:43`.
- **Síntoma:** Si PVGIS cae, API entero da 502 sin fallback.
- **Riesgo Gemini:** "Denial-of-Wallet" — atacante satura nuestras quotas con spam a `/evaluacion`.
- **Fix:** `tenacity.retry(stop=stop_after_attempt(3), wait=wait_exponential(min=2,max=10))` + timeout 30s.
- **Tiempo:** 45 min.

**#5 — Next.js 15.5.15 con 2 CVEs HIGH (Middleware bypass, cache poisoning)**
- **Archivo:** `web/package.json`.
- **Fix:** `npm audit fix` o bump a `next@15.5.18`. Verificar que no rompe build.
- **Tiempo:** 20 min + CI validation.

**#6 — Hono dependency con 5 CVEs HIGH**
- **Archivo:** `web/node_modules/hono` (transitiva).
- **Fix:** bump Hono al rango parcheado.
- **Tiempo:** 15 min + CI validation.

### 🟡 MEDIUM (post-experto)

**#7 — Dark mode tokens definidos pero sin ThemeProvider/Toggle**
- **Archivo:** `web/src/app/globals.css` + `web/src/app/layout.tsx`.
- **Síntoma:** `.dark {}` definido pero nada añade la clase a `<html>`. Feature muerta.
- **Fix:** instalar `next-themes`, añadir `ThemeProvider` en layout, `ThemeToggle` junto a `LanguageToggle`.
- **Tiempo:** 1 h.

**#8 — Sin navegación entre páginas**
- **Archivo:** `web/src/app/page.tsx`.
- **Síntoma:** `/evaluacion` y `/api` solo accesibles por URL directa. Experto no descubre.
- **Fix:** nav minimal en layout con links Home/Evaluación/API + `usePathname` para active state.
- **Tiempo:** 30 min.

**#9 — Touch targets <44px**
- **Archivo:** `web/src/components/ui/button.tsx`.
- **Síntoma:** `size="lg"=40px`, `size="sm"=36px`. WCAG AAA pide ≥44px.
- **Fix:** subir `lg` a `h-11` (44px) o añadir `min-h-[44px]` en componentes touch-críticos.
- **Tiempo:** 30 min + visual QA.

**#10 — `<textarea>` y `<select>` nativos con className duplicado**
- **Archivo:** `web/src/components/{LeadForm,EstimatorForm}.tsx`.
- **Fix:** reemplazar con shadcn `Textarea` y `Select`.
- **Tiempo:** 1 h.

---

## Puntos ciegos (Gemini identificó, ninguna auditoría detectó)

### A. Doble contabilidad de pérdidas (potencialmente crítico)
**Hipótesis:** PVGIS-TMY que descargamos ya tiene mermas del sistema asimiladas (pérdidas atmosféricas, ground reflection). Si `pvwatts_chain` aplica adicionalmente sus `losses_parameters` (~15%), estamos contando dos veces. Esto podría explicar parte del bias +13-33%.

**Validación propuesta:** correr simulación "zero-loss" en ambos motores (pvlib local + PVGIS-server) y comparar. Si en zero-loss hay gap → el bug está en irradiancia/temperatura. Si coinciden → el bug está en la cadena de pérdidas.

**Acción:** crear `tools/zero_loss_comparison.py` similar a los E0 scripts. Estimación: 2 h.

### B. Validación del modelo económico CFE 2026
**Hipótesis:** Los escalones tarifarios DAC y los límites de "alto consumo" pueden no estar calibrados a la inflación 2026. Si las reglas están desactualizadas, el cálculo de ROI/payback es basura sin importar la precisión del modelo PV.

**Validación:** correr 10 casos con consumos típicos (200/400/600/1500 kWh bimestrales) y comparar el bill output contra app.cfe.mx en vivo. Estimación: 1 h.

### C. Denial-of-Wallet (Hardening upstream)
**Hipótesis:** PVGIS y Overpass tienen rate limits y costos (Overpass es donado). Sin timeout/retry y sin cache TTL bien configurado, un atacante puede usar nuestro endpoint público para saturar nuestras quotas → IP banneada para todos los usuarios legítimos.

**Fix:** ya está en #4 arriba. Adicional: cache TTL agresivo + circuit breaker.

---

## Plan de acción priorizado (Gemini-aligned)

### Sprint F1 (1 h, hoy)
1. **Fix #1** hourly_data → None (15 min)
2. **Fix #2** losses_frac decision (20 min)
3. Push + CI verde (15 min)
4. Update HANDOFF-experto-pv.md aclarando que hourly_data está pendiente (10 min)

### Sprint F2 (1.5 h)
5. **Fix #4** timeout/retry tenacity (45 min)
6. **Fix #5+#6** npm audit fix (35 min)
7. Test que CI sigue verde (10 min)

### Sprint F3 (2 h — investigación)
8. **Punto ciego A** zero-loss comparison (2 h)
9. Documentar findings en `TIJUANA-GAP-INVESTIGATION-v2.md`

### Sprint F4 (1 h — validación)
10. **Punto ciego B** CFE 2026 sanity check (1 h)

### Sprint F5 (2-3 h — UX post-bloqueantes)
11. **#8** Navegación entre páginas (30 min)
12. **#9** Touch targets 44px (30 min)
13. **#10** Shadcn primitives (1 h)

### Diferido (no urgente)
- **#3** Bias Tijuana → espera experto PV humano
- **#7** Dark mode toggle (1 h cuando alguien lo pida)

---

## Comparativa vs AUDIT-FULL-2026-05-15

| Dimensión | 2026-05-15 | 2026-05-16 | Δ |
|---|---:|---:|---:|
| Global | 94 | 79 | -15 |
| Funcional | 92 | 73 | -19 |
| Seguridad | 90 | 89 | -1 |
| Calidad | 92 | 78 | -14 |
| UX/UI | 88 | 60 | -28 |

**Razón principal de la bajada:** auditorías más rigurosas (UX, responsive) y nuevo endpoint `/v1/expert-estimate` con issues que no existían en la versión anterior. NO es regresión real, es mejor medición.

---

## Métricas adyacentes (referencia)

- pytest: 466/466 verdes
- Vitest: 40/40 verdes
- Playwright E2E: 16/16 verdes
- ruff: 0 errors
- Lighthouse mobile: a11y 100, bp ≥95, seo 100, perf no-gate
- Bundle home: 180 kB (≤190 kB budget)
- Bundle /evaluacion: 104 kB (lazy)
- CI 4/4 jobs verde en main

Estos siguen sólidos. El score 79 baja por dimensiones que estos tests NO cubren (UX, dominio PV).

---

## Próximo paso recomendado

**Hoy (1 h):** ejecutar Sprint F1 — son los 2 issues bloqueantes que cuestan 30 min y desbloquean al experto PV. Si Marx aprueba, los implemento autónomamente con loop de validación CI verde.

**Esta semana (4-5 h):** Sprints F2-F4 antes de mandar el link al experto. F3 (zero-loss comparison) puede aclarar si el bias es por doble contabilidad — eso sería un finding que el experto agradecería tener ya investigado.
