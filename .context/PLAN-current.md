# PLAN — Sprint L (post L2.5) · L3 + L5 restantes (2026-05-20)

**Branch base:** `main` post-L2.5 commit (próximo). Bundle K + L2.5 ya verde local.
**Estado L1-L4 + L2.5:** ✅ cerrados. CI Sprint K verde, cross-audit Gemini documentado, golden paths Playwright verdes, 3 P0 + 2 P1 + 2 P2 del audit cerrados.
**Filosofía:** calidad > velocidad. Eficiencia > velocidad.

## Tareas restantes en orden de dependencia

### L3 — Backend `pv.monthly_kwh` real PVGIS hourly→monthly (3-4h)

**Objetivo:** reemplazar el perfil sintético del Sparkline H4 (`MonthlySparkline.tsx`) con datos PVGIS hourly agregados por mes. Hoy se etiqueta "Distribución estimada" — es deuda honesta pero sigue siendo deuda.

**Pasos:**
1. **Backend** `src/solarscan_mx/pv_calculation/`:
   - Agregar agregación hourly→monthly: `monthly_kwh: list[float]` len=12.
   - Aplicar al `pvwatts_chain` y/o `pvgis_server` (según feature flag activo en prod). No nueva llamada PVGIS — usar el hourly que ya viene de la corrida actual.
2. **API** `src/solarscan_mx/api/main.py`:
   - `EstimateResponse.pv.monthly_kwh: Optional[List[float]] = None`.
   - Poblar en handler `/estimate`.
3. **Frontend** `web/src/lib/api.ts`: añadir `monthly_kwh?: number[]` al tipo `pv`.
4. **Frontend** `web/src/components/MonthlySparkline.tsx`:
   - Si `monthly_kwh` viene con length=12 y todos > 0 → usar.
   - Fallback al perfil sintético con etiqueta más prominente "Estimación basada en perfil típico MX".
5. **Tests Python** (+3 nuevos):
   - `sum(monthly_kwh) ≈ annual_kwh` ±2%.
   - `len(monthly_kwh) == 12` siempre.
   - Distribución MX: mes max en abril-mayo, mes min en diciembre-enero (>25° lat).
6. **Tests Vitest** (+1): MonthlySparkline rinde con `monthly_kwh` real vs fallback (snapshot).

**Criterio:** 502+3 pytest, 164+1 vitest, sparkline CDMX muestra perfil PVGIS real (max/min diferentes del perfil sintético).

**Bloqueante para:** L5 (queremos deploy con monthly_kwh real, no sintético).

---

### L5 — Deploy Vercel + HF Spaces (30 min)

**Objetivo:** lo que está en `main` post-L2.5 + L3 pasa a prod. Sin esto, los fixes son invisibles.

**Pasos:**
1. **Backend HF Spaces:**
   - `umask 077 && cat > /tmp/.hf_tok_solarscan <<<"<token>"`
   - `git push https://Marxito:$(cat /tmp/.hf_tok_solarscan)@huggingface.co/spaces/Marxito/solarscan-mx-api main`
   - URLs display redactadas via `sed`. Borrar token.
   - Smoke: `curl https://marxito-solarscan-mx-api.hf.space/health` HTTP 200.
2. **Frontend Vercel:**
   - `cd web && vercel deploy --prod --yes`.
3. **Smoke test prod (5 rutas):** `/`, `/mis-calculos`, `/comparar`, `/api`, `/evaluacion` → HTTP 200, sin 5xx.
4. Actualizar `.context/DEPLOY.md` con URLs + commit hash + fecha.

**Criterio:** 5 rutas verdes en prod + DEPLOY.md actualizado.

---

## Backlog post-cross-audit (NO bloquea L3/L5)

Items P1/P2 del audit Gemini que NO entraron a L2.5 porque son UX/refactor:
- **P1.2** Reemplazar `window.prompt`/`window.confirm` en MisCalculosPage por Dialog shadcn.
- **P1.4** Toast en `/comparar` cuando IDs solicitados no existen (FIFO MAX_SAVED=20).
- **P2.1** Separar `activeDraft` vs `savedCalculations` (eliminar polimorfismo `id: string`).

## Pausa SOLO si:
- L3 backend revela que PVGIS hourly no está disponible para el endpoint que se usa en prod → re-arquitectura.
- L5 falla por auth HF / Vercel quota → fix de credenciales antes de continuar.
- Algún test verde local falla en CI por diferencia de entorno → diagnosticar, no skipear.

## Métricas target post-L3 + L5
- 505 pytest verdes (era 502; +3 monthly_kwh).
- 165 Vitest verdes (era 164; +1 MonthlySparkline).
- 3/3 Playwright golden paths verdes (sin cambio).
- 5 rutas verdes en prod.
- Bundle home ≤ 130 kB.
- DEPLOY.md actualizado con commit final.
