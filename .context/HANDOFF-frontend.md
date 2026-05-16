# HANDOFF — Frontend (Next.js 15 + Tailwind v4 + shadcn)
**Área:** UI web | **Última actualización:** 2026-05-15

## Capacidades del módulo

- **Estimador PV**: form de coordenadas + parámetros (capacidad, tilt, azimut)
  con presets Nicolás Romero / Mérida / Tijuana — `EstimatorForm.tsx`
- **Ingesta CFE multi-modo** (`ReceiptUploader.tsx` wrapper):
  - **XML CFDI**: dropzone multi-file (1-6) → `XmlIngestForm.tsx`
  - **Manual**: form select tariff + state/muni opc + 6 inputs kWh →
    `ManualIngestForm.tsx`
  - **Review compartido**: `ExtractionReview.tsx` muestra tariff/anual/historial
    con badges de confidence y filtrado de bimestres dirty (estimados o >65d)
- **Aviso de Privacidad (LFPDPPP)** fetched de `/legal/aviso-privacidad`
  y mostrado en `Dialog` antes del consent checkbox
- **Disclaimer sesgo motor PV**: `EstimateDisclaimer.tsx` colapsable amber-50
  con +13% a +33% en header (visible en card de resultados)

## Decisiones clave

- **Tabs implementadas a mano** (estado React + 2 botones role="tablist") en
  vez de instalar `@radix-ui/react-tabs` — evita 1 dep adicional para
  funcionalidad trivial
- **Consent global** en el wrapper, no por tab — UX más limpia y compliance
  cubre ambos métodos de captura
- **First Load JS budget**: 180 kB. Hoy 164 kB (margen 16 kB). Cada nueva
  feature debe medirse con `npm run build`
- 2026-05-15: refactor a 4 componentes (Xml/Manual/Review/Disclaimer) en
  lugar de un mega-component para que cada uno sea testeable por separado

## Capacidades NO disponibles

- **PDF/imagen del recibo**: no se acepta. El usuario debe descargar XML
  CFDI desde app.cfe.mx o usar el form manual
- **Mapa interactivo**: no implementado todavía. Bloquea P0.2 (E2E Playwright
  necesita click-to-bbox). Patrón: Leaflet o MapLibre — pendiente
- **Tests unitarios React**: no hay infra Jest/Vitest aún. Tests Playwright
  E2E llegan en Sprint 4 (P0.2)

## Tests y cómo correrlos

```bash
cd /Users/Marx/Projects/solarscan-mx/web
npm run build      # type-check + linting + bundle
npm run dev        # desarrollo localhost:3000
```

- TypeScript estricto activo en `tsconfig.json`
- ESLint integrado con Next 15 (rules from `eslint-config-next`)
- Sin tests automatizados todavía — llegan en Sprint 4 (Playwright)

## Resultados Sprint 4 + Sprint 7 (2026-05-15)

- **Playwright E2E**: 2 specs verdes en ~10s (`npm run e2e`), screenshots en
  `web/test-results/screenshots/`
- **Lighthouse desktop** (`docs/lighthouse-2026-05-15.report.html`):
  - Performance **98**, Accessibility **100**, Best Practices **100**, SEO **100**
- **Lighthouse mobile** (`docs/lighthouse-2026-05-15-mobile.report.html`):
  - Performance **95**, Accessibility **100**, Best Practices **100**, SEO **100**
  - Core Web Vitals: FCP 1.0s, LCP 2.6s, CLS 0, TBT 170ms, Speed Index 1.7s
- **Latencia p95 /estimate** (`bench/latest_p95.json`): 40 ms con cache
  PVGIS TMY caliente; warmup descartado. Target original <10s, cumplido 250×.

## Próximos pasos del área

- **Futuro**: mapa interactivo de bbox (Leaflet o MapLibre); selector de
  fecha o filtro temporal del TMY
- **Futuro**: Lighthouse mobile preset cuando agreguemos viewport responsive
  específico (hoy 164 kB First Load es OK para mobile pero conviene verificar)
