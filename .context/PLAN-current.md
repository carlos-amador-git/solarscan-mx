# PLAN — Sin sprint activo (sync 2026-05-31)

Producción LIVE end-to-end. Sprints L + M + N en main. Audit full v2 = **92/100 GO**.
El backlog explícito post-L (P1.2 / P1.4 / P2.1) quedó **cerrado por Sprint M** — ya no es deuda.

Próximos sprints a definir por el CEO.

## Pendientes reales (verificados contra código, 2026-05-31)

| ID | Tipo | Descripción | Archivo / referencia |
|----|------|-------------|----------------------|
| N1 | Backend | Homologar `monthly_kwh` en motor PVGIS server para habilitar comparativa mensual entre motores | `src/solarscan_mx/pv_calculation/pvgis_server.py` |
| N2 | Decisión | Cerrar/reescribir blocker PV (doc 2026-04-27 obsoleto; bias Tijuana refutado) | `.context/BLOCKERS.md` |
| N3 | UX | Service Worker offline read-only (lectura de cálculos guardados) | recomendación audit #2 |
| N4 | Analítica | Analytics ético sin cookies (Plausible/similar) para drop-off del wizard | recomendación audit #3 |
| N5 | QA | Re-correr pytest/Vitest/Playwright tras Sprint N (no re-medido) y evaluar audit full v3 | — |

## Referencias
- `.context/STATUS.md` — estado actual y métricas.
- `.context/DEPLOY.md` — URLs prod y procedimientos.
- `.context/DECISIONS.md` — decisiones técnicas con razones.
- `.context/AUDIT-FULL-2026-05-23.md` — audit vigente 92/100.
- `.context/CROSS-AUDIT-I-J-K-2026-05-19.md` / `CROSS-AUDIT-L2.5-RE-VERDICT-2026-05-20.md` — audits Gemini.
