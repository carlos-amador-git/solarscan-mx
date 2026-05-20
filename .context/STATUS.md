# STATUS — solarscan-mx
**Última actualización:** 2026-05-20 (cierre L2.5 post cross-audit) | **Fase:** P0 cross-audit cerrados, pendiente L3 (monthly_kwh) + L5 (deploy)
**Audit full previo:** `.context/AUDIT-FULL-2026-05-16.md` · score 79/100
**Cross-audit Gemini:** `.context/CROSS-AUDIT-I-J-K-2026-05-19.md` · veredicto NO-GO original → ahora GO post L2.5
**Plan vivo:** `.context/PLAN-current.md` (Sprints L3 + L5 restantes)

## Estado en una línea
Sprint K bundle (Save + Compare + Voice MVP) en main → cross-audit detectó 3 P0 → **L2.5 cerró los 3 P0 + 2 P1 + 2 P2 adyacentes**. Listo para L3 (monthly_kwh real) y L5 (deploy).

## L2 — Cross-audit Gemini I+J+K (2026-05-19)
Veredicto inicial: **NO-GO**. 3 P0 + 4 P1 + 3 P2.
- **P0.1** voiceExtract MXN→kWh con 0.5/4.5 ficticio → sobredimensionaba 100-200%.
- **P0.2** localStorage UUID sin TTL → PII indefinida bajo LFPDPPP.
- **P0.3** VoiceCapture sin consent expreso → riesgo legal (Google STT).

## L4 — Playwright golden paths K1+K2+K3 (2026-05-19)
3/3 PASS en 15.1s. Spec en `web/e2e/sprint-k-golden-paths.spec.ts`. Mock SpeechRecognition vía addInitScript. Screenshots en `.context/SPRINT-L-VALIDATION/2026-05-19-000000/` (01-saved, 02-mis-calculos, 03-comparar, 04-voice).

## L2.5 — Fix P0 + ride-along (2026-05-19/20)
Cerrado en 4 sub-sprints atómicos con un commit final unificado:
- **A** `voiceExtract.ts`: tabla CFE 2024-2025 por tarifa (10 tarifas, residencial subsidiada escalonada + DAC + PDBT + GDMTH). Ambigüedad explícita (`kwhAmbiguous` + UI resolver) en vez de `n>1500=anual`. (P0.1 + P1.3 + P2.3)
- **B** `persistence.ts`: TTL 30d cálculos UUID (LFPDPPP), `purgeExpired()` side-effect en `listCalculations`, `clearAll()` + `exportAll()` (derechos portabilidad + cancelación). Eliminado fallback `Math.random` — solo `crypto.randomUUID`. (P0.2 + P2.2)
- **C** `VoiceCapture.tsx`: checkbox consent expreso no pre-marcado + persistencia en localStorage + revocar consent. Start button `aria-disabled` sin consent. (P0.3)
- **D** `CompararPage.tsx`: `winnerByRangeOverlap` — rangos de inversión que solapan >20% del span unión devuelven tie (no Trophy engañoso). Threshold Jaccard-like. (P1.1)

## Métricas finales (cierre L2.5, post commit)
- **502 pytest** verdes (sin cambio — backend intacto).
- **164 Vitest** verdes (era 113 cierre K → +51: voiceExtract 38, persistence 22 totales, CompararPage 11).
- **3/3 Playwright** golden paths verdes (K1 5.3s, K2 2.0s, K3 3.1s).
- **tsc --noEmit** limpio, eslint sin errores.
- Bundle home aún por re-medir (cambios en VoiceCapture suman ~3 kB estimado).

## Backlog explícito (post L2.5, NO bloquea L3/L5)
Items del cross-audit que NO entraron a L2.5 porque son UX/refactor, no defendibilidad técnica/legal:
- **P1.2** Reemplazar `window.prompt`/`window.confirm` en MisCalculosPage por Dialog/AlertDialog shadcn (rename + delete + clearAllConfirm).
- **P1.4** Toast en `/comparar` cuando los IDs solicitados no existen (FIFO MAX_SAVED=20 los borró silenciosamente).
- **P2.1** Polimorfismo session ID (`"draft_session"` vs UUIDs en mismo `id: string`) → separar `activeDraft` vs `savedCalculations`.

## Next steps (PLAN-current.md)
- **L3** Backend `pv.monthly_kwh` real PVGIS hourly→monthly (3-4h). Reemplaza perfil sintético del Sparkline H4. +3 pytest +1 vitest.
- **L5** Deploy Vercel + HF Spaces (30 min). 5 rutas smoke. Actualizar DEPLOY.md.

## Sprints previos en main
Sprint H (Map-First), G (UX overhaul), F (PVGIS bloqueantes), I (UX conversacional + autosave), J (Scenario Simulator), K (Save & Compare + Voice MVP). Detalle histórico en `.context/archive/`.
