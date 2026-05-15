# AUDIT-FULL — sunscan-app
**Fecha:** 2026-04-26 | **Score global:** 35/100 | **Modo:** /audit-full · 4 auditorías paralelas (4 N/A)

**Branch:** `main` (clean) · **CWD:** `/Users/Marx/Projects/sunscan-app` · **Sesión:** Opus 4.7 (1M)

## Score global por auditoría

| Auditoría | Score | Peso (re-ponderado) | Aporte | Estado |
|---|---:|---:|---:|---|
| Smoke Test | N/A | — | — | (hecho E2E manualmente — pipeline corre) |
| Funcional | **36/100** | 30.8% | 11.1 | Pipeline corre pero produce basura |
| Seguridad | **54/100** | 30.8% | 16.6 | 26 CVEs en deps + sin validación de input |
| Calidad código | **27/100** | 23.1% | 6.2 | 0 tests, 0 docstrings, 0 manejo de errores |
| Hardening IA | **4/100** | 15.4% | 0.6 | Sin un solo guardrail activo |
| Diseño UX/UI | N/A | — | — | (no UI todavía) |
| Responsive | N/A | — | — | (no UI todavía) |
| Accessibility | N/A | — | — | (no UI todavía) |
| **TOTAL ponderado** | **35/100** | 100% | **34.5** | ❌ NO apto para UI sin fixes |

> **Nota de re-ponderación:** las 4 auditorías de UI (smoke, diseño, responsive, a11y) son N/A porque sunscan-app es Python puro sin frontend todavía. Sus pesos (35% combinados) se redistribuyen proporcionalmente a las 4 audits aplicables.

**Lectura ejecutiva:** Pipeline E2E funciona técnicamente (validado hoy) pero los outputs son **inutilizables** para decisiones reales. Score 35/100 refleja: código frágil + 91% ruido en detección de tejados + cálculos solares con bugs físicos + cero hardening sobre el modelo de IA.

---

## Hallazgos cruzados críticos (convergencia entre auditorías)

### Calidad + Funcional + Hardening IA
- **Q-04 + SH-01 + H-04**: el output del pipeline está **doblemente comprometido**: (a) 91% de polígonos son ruido (thresholds 0.24/0.24 + sin filtro post-modelo), (b) `sunlight_hours` calcula `noon − sunrise` en lugar de `sunset − sunrise` → **TODA la energía está subestimada al 50%**. Los números finales son matemáticamente correctos pero físicamente absurdos.

### Funcional + Seguridad + Hardening IA
- **D-01 + S-04 + H-02**: `BoundingBox` (`definitions.py:4-11`) acepta cualquier float sin validación. Permite: (a) lat/lon fuera de rango, (b) bbox invertida (north < south), (c) cruce del antimeridiano, (d) bbox de ciudad completa que dispara descarga de GBs y OOM kill. Si esto se expone como API, es vector de DoS.

### Seguridad + Calidad
- **S-01 + S-02 + Q-02**: `torch 2.1.2` tiene 7 CVEs activos + `transformers 4.39.3` tiene 13 CVEs activos. El más crítico (**CVE-2025-32434, CVSS 9.3**) es RCE via `torch.load` — afecta directamente la carga del checkpoint SAM. Las versiones pinadas en `requirements_local.txt` están EOL.

### Calidad + Funcional
- **Q-03 + CE-01 + SH-02**: cero `try/except` en flujo principal + `pyproj.Transformer` puede invertir lat/lon sin `always_xy=True` + crash en latitudes polares por listas de tamaño desigual = errores silenciosos generalizados. Ningún log diagnóstico cuando algo sale mal.

---

## Herramientas ejecutadas

| Herramienta | Resultado |
|---|---|
| bandit -ll -ii | 0 issues (185 LoC) |
| pip-audit | **26 CVEs** en 5 paquetes (torch×7, transformers×13, geopandas×1, fiona×2, pip×3) |
| semgrep --config=auto | 0 findings (290 reglas) |
| grep secretos manual | 0 secretos hardcodeados |
| git check-ignore | data/, models/ ignorados; **.venv/ NO está en .gitignore** |
| gitleaks | NO disponible (brew aún instalando) |
| trivy | NO disponible (brew aún instalando) |
| pytest | NO existe — cero tests |

---

## Top 10 issues críticos (priorizados P0/P1/P2)

| # | ID | Sev | Audit | Descripción | Ubicación |
|---|---|---|---|---|---|
| 1 | **SH-01** | P0 | Funcional | `sunlight_hours` usa `noon-sunrise` (mitad del día) en lugar de `sunset-sunrise`. **Toda la energía 50% subestimada.** | `solar_energy.py:46-50` |
| 2 | **H-01/F-01** | P0 | Hardening+Func | 91% polígonos son ruido (área <1m²). Sin filtro post-modelo. Outputs físicamente absurdos. | `sunscan_process.py:34-40` |
| 3 | **Q-02/S-01** | P0 | Calidad+Seg | CVE-2025-32434 (CVSS 9.3 RCE) en torch ≤2.5.1 — afecta carga de SAM checkpoint | `requirements_local.txt` |
| 4 | **H-02/S-04/D-01** | P0 | Hardening+Seg+Func | BoundingBox sin validación: rangos imposibles, bbox invertida, cruces antimeridiano | `definitions.py:4-11` |
| 5 | **H-03** | P0 | Hardening | Sin fallback ni OOM handling. SAM ViT-H (2.5GB) + 8GB iMac = riesgo OOM kill silencioso. Sin vit_b fallback. | `sunscan_process.py:29` |
| 6 | **CE-01/Q-05** | P1 | Funcional+Calidad | `pyproj.Transformer` sin `always_xy=True` puede invertir lat/lon → cálculos solares geográficamente erróneos | `solar_energy.py:67` |
| 7 | **SH-02/Q-04** | P1 | Funcional+Calidad | Crash en latitudes polares: listas `sunrise/sunset/noon` quedan de tamaño distinto al saltar días con error | `solar_energy.py:37-41` |
| 8 | **Q-01** | P1 | Calidad | Cero tests. Sin pytest, sin coverage. | Proyecto completo |
| 9 | **Q-03** | P1 | Calidad | Sin try/except en `processing_routine`. Errores propagan sin log | `entrypoint.py:76` |
| 10 | **H-05** | P2 | Hardening | Sin seed determinista en torch/numpy. Mismo bbox produce polígonos distintos cada ejecución → no reproducible | global |

---

## Convergencia de causas raíz

Las 4 auditorías independientes apuntan a **tres causas raíz**:

1. **Falta de validación post-modelo IA** → Hardening, Funcional y Calidad lo señalan. Es el origen del 91% de ruido.
2. **Falta de validación en frontera de entrada** (`BoundingBox`) → Hardening, Seguridad, Funcional lo señalan. Es vector de bugs y eventual DoS.
3. **Cero infraestructura de manejo de errores** (try/except, logs, fallbacks, retries) → Calidad, Funcional, Hardening lo señalan. Cada falla es silenciosa.

---

## Recomendación ejecutiva (decisión de plan)

**NO construir UI Next.js+FastAPI todavía.** Si se hace ahora, los usuarios verán números con apariencia de legitimidad para decisiones de inversión solar que están **basados en 50% de error físico + 91% de ruido vectorial**. Riesgo profesional alto para MD Consultoría como integrador.

**Sprint propuesto antes del UI** (estimado 3–5 días, no parte de este reporte que es solo diagnóstico):
1. Fix bug físico de `sunlight_hours` (P0-#1) — 30 min
2. Filtro post-modelo por área mínima + threshold dinámico (P0-#2) — 4h
3. Bump torch a ≥2.6.0 + transformers (P0-#3) — 1h + tests de regresión
4. Validación de BoundingBox + límite de área (P0-#4) — 2h
5. Fallback vit_b + try/except + logs (P0-#5, P1-#9) — 1 día
6. Tests E2E de regresión sobre los outputs (P1-#8) — 1 día

Score esperado post-fixes: **70–80/100** → apto para UI.

---

## Próxima auditoría sugerida

Re-correr `/audit-full` después del sprint de fixes. Comparar deltas. Si llega a ≥75, autorizar diseño de UI Next.js+FastAPI.

## Reportes individuales

- [`AUDIT-FUNCIONAL-2026-04-26.md`](AUDIT-FUNCIONAL-2026-04-26.md) (16 KB)
- [`AUDIT-SEGURIDAD-2026-04-26.md`](AUDIT-SEGURIDAD-2026-04-26.md) (9 KB)
- [`AUDIT-CALIDAD-2026-04-26.md`](AUDIT-CALIDAD-2026-04-26.md) (5 KB)
- [`AUDIT-HARDENING-IA-2026-04-26.md`](AUDIT-HARDENING-IA-2026-04-26.md) (15 KB)
