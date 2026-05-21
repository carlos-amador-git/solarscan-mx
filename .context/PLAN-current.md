# PLAN — Cerrado (2026-05-20)

Sprint L completo y deployed end-to-end. Frontend Vercel + Backend HF Spaces LIVE.

Sin plan activo. Próximos sprints a definir por el CEO.

Ver:
- `.context/STATUS.md` — estado actual y métricas.
- `.context/DEPLOY.md` — URLs prod y procedimientos.
- `.context/DECISIONS.md` — decisiones técnicas con razones.
- `.context/CROSS-AUDIT-I-J-K-2026-05-19.md` — audit Gemini original.
- `.context/CROSS-AUDIT-L2.5-RE-VERDICT-2026-05-20.md` — re-audit post-L2.5.

## Backlog explícito (deuda técnica priorizada)

| ID | Tipo | Descripción | Archivo |
|----|------|-------------|---------|
| P1.2 | UX | Reemplazar `window.prompt`/`window.confirm` por Dialog/AlertDialog shadcn | `MisCalculosPage.tsx` |
| P1.4 | UX robustez | Toast cuando IDs en `?ids=` no existen (FIFO MAX_SAVED=20 los borró) | `CompararPage.tsx` |
| P2.1 | Refactor | Separar `activeDraft: CalculationInput \| null` vs `savedCalculations: SavedCalculation[]` — eliminar polimorfismo `id: string` con `draft_session` mágico | `persistence.ts` |
