# STATUS — solarscan-mx
**Última actualización:** 2026-05-20 (cierre Sprint L completo) | **Fase:** LIVE en producción end-to-end
**Audit full previo:** `.context/AUDIT-FULL-2026-05-16.md` · score 79/100
**Cross-audit Gemini I+J+K:** `.context/CROSS-AUDIT-I-J-K-2026-05-19.md` · NO-GO original
**Re-verdict post L2.5:** `.context/CROSS-AUDIT-L2.5-RE-VERDICT-2026-05-20.md` · GO-CON-CONDICIONES → GO post L2.5.1
**Plan vivo:** `.context/PLAN-current.md`
**Deploy:** `.context/DEPLOY.md`

## Estado en una línea
Sprint L cerrado completo. Bundle I+J+K + L2.5 + L3 + L2.5.1 en producción end-to-end. Frontend Vercel + Backend HF Spaces, monthly_kwh real activo, todos los P0 del audit cerrados.

## Sprint L — Ciclo completo (2026-05-19 → 2026-05-20)
1. **L1** verify CI verde sprint K (`2c1e000`): ✅
2. **L2** cross-audit Gemini I+J+K: ✅ NO-GO original → 3 P0 + 4 P1 + 3 P2
3. **L4** Playwright golden paths K1+K2+K3: ✅ 3/3 verde
4. **L2.5** fix P0 + ride-along (commit `28741d0`): ✅ — voiceExtract CFE table, persistence TTL+clearAll, VoiceCapture consent, winnerByRangeOverlap
5. **L3** backend pv.monthly_kwh real PVGIS hourly→monthly (commit `a08a4c6`): ✅
6. **L2.5.1** fix Gemini re-audit conditions (commit `1021c7f`): ✅ — privacy link, uuid LAN fallback, purgeExpired guard, winnerByRangeOverlap union=0 guard
7. **L5** deploy Vercel + HF Spaces: ✅ — LIVE

## Producción (LIVE)
- Frontend: https://solarscan-mx.vercel.app — 5/5 rutas 200
- Backend: https://Marxito-solarscan-mx-api.hf.space — health + docs + estimate verdes
- `pv.monthly_kwh` validado live: CDMX 5 kWp → 12 valores reales (max marzo 805, min sep 488 kWh)

## Métricas finales (post Sprint L completo)
- **508 pytest** verdes (502 cierre K → +6 monthly_kwh).
- **181 Vitest** verdes (113 cierre K → +68: voiceExtract 38, persistence 26, CompararPage 14, MonthlySparkline 11; ajustes deduplicados).
- **3/3 Playwright** golden paths K1+K2+K3 verdes en re-runs múltiples.
- **tsc --noEmit** limpio, eslint 0 errors.
- 3 commits en main: `28741d0` (L2.5), `a08a4c6` (L3), `1021c7f` (L2.5.1), + commit deploy doc.

## Auditorías documentadas
- `CROSS-AUDIT-I-J-K-2026-05-19.md` — Gemini original detectó 3 P0 (heurística MXN→kWh, PII sin TTL, voz sin consent expreso).
- `CROSS-AUDIT-L2.5-RE-VERDICT-2026-05-20.md` — Gemini re-audit GO-CON-CONDICIONES detectó 1 nuevo P0 legal (consent sin link) + 1 P1 estabilidad (uuid LAN) + 2 P2.

## Backlog explícito (post Sprint L — NO bloquea features futuras)
Items del cross-audit original que NO entraron a L2.5 porque son UX/refactor, no defendibilidad técnica/legal:
- **P1.2** Reemplazar `window.prompt`/`window.confirm` en MisCalculosPage por Dialog shadcn.
- **P1.4** Toast en `/comparar` cuando IDs solicitados no existen.
- **P2.1** Polimorfismo session ID `draft_session` vs UUIDs → separar `activeDraft` vs `savedCalculations`.

## Next steps
Sin sprints inmediatos planificados. Posibles siguientes:
- Cerrar backlog P1.2/P1.4/P2.1 si el usuario lo prioriza.
- Auditoría full v2 (vs `AUDIT-FULL-2026-05-16` score 79/100 — esperamos mejora >85/100 con los fixes L2.5+L3+L2.5.1).
- Features nuevas (preferencia del CEO).

## Sprints previos en main
Sprint H (Map-First), G (UX overhaul), F (PVGIS bloqueantes), I (UX conversacional + autosave), J (Scenario Simulator), K (Save & Compare + Voice MVP), L (cross-audit + fixes + monthly_kwh real + deploy). Detalle histórico en `.context/archive/`.
