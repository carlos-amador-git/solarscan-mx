# Brief UX/UI — solarscan-mx (2026-05-31)

Objetivo: review profundo por sección para mejorar UX/UI. El frontend está en
`web/` (Next.js 15 + Tailwind + shadcn). Screenshots reales (puertos 3055) en
esta misma carpeta.

## Estándares obligatorios (rules/design-standards.md)
- NUNCA Inter/Roboto/Arial. Máx 2 familias. Pesos extremos (300 vs 700-900).
- Color CSS variables, regla 60-30-10. Vibrante solo en CTAs. Desaturar secundarios.
- Escala spacing 4px. Empezar con exceso de blanco. Sombras > bordes.
- Radius: 6/8/12. shadcn > custom. Cero inline styles. Mobile-first.
- Estados: default/hover/focus/disabled; loading(skeleton)/empty/error/success. Framer Motion.
- NO gradientes púrpura sobre blanco. NO layouts 12-col predecibles sin variación.

## Hallazgos por sección (observación visual directa)

### `/` HOME (map-first) — PRIORIDAD ALTA, "se ve horrible"
- H1 "Potencial solar para techos en México" y labels en **texto oscuro SIN scrim**
  sobre imagen satelital → ilegibles, bajo contraste.
- Paneles translúcidos ("Parámetros del sistema" + resultado ~8,500 kWh) **encimados**
  sobre el mapa, sensación recargada.
- Barra translúcida gris a media altura ("El resultado aparecerá aquí…") con bajo contraste.
- En full-page el **mapa solo ocupa ~1/3 superior** y queda enorme vacío blanco abajo
  (problema de altura del contenedor del mapa / layout).
- Brújula azimut (Sur) top-right: OK. Nav minimalista: OK. CTAs naranja: OK.

### `/evaluacion` (experto PV) — sólida
- Waterfall de pérdidas, comparativa contra PVGIS, bandas P50/P90/P95, metodología.
- Densa pero ordenada, monocroma. Posible mejora: jerarquía visual / agrupación.

### `/comparar` — bugs menores
- Glifo de flecha **duplicado**: "← ← Volver a Mis cálculos" (icono + "←" literal en texto).
- CTA "Volver a Mis cálculos" **repetido 2 veces** (link arriba + botón en card vacía).
- Empty state pelón; podría ser más guía/ilustrado.

### `/mis-calculos` — buena
- Banner privacidad LFPDPPP (amber), badge mono "ALMACENAMIENTO LOCAL · MÁX 20 · SIN AUTH".
- Empty state con CTA claro. On-brand.

### `/api` — pulida
- Docs dev: 3 cards (OpenAPI/Código/Privacidad), endpoints con curl/JS/Python colapsables,
  términos con personalidad. Acentos verdes. Buen referente del lenguaje visual del proyecto.

## Referencia de tratamiento de mapas — agrorentable-geosuite
`frontend/src/components/maps/` (Leaflet). Patrones a emular en la home:
- `BaseLayerSelector`: selector flotante `bg-white/95 backdrop-blur-sm rounded-xl shadow-lg`,
  botones icono+label, estado activo con `ring-2 ring-primary-500`. 4 basemaps:
  Mapa(OSM) / Satélite(Esri) / Oscuro(Carto dark) / Terreno(OpenTopo).
- `zoomControl:false` + controles custom. Popups con grids color-coded.
- `MobileMapDrawer` para móvil. `LayerPanel` con animaciones escalonadas (stagger).
- Mapa a **pantalla completa** como lienzo, paneles flotantes encima con buen contraste.

## Pregunta para Gemini
Por CADA sección (con foco en HOME), proponer mejoras UX/UI concretas y accionables,
respetando los estándares y el lenguaje visual ya existente en `/api` y `/mis-calculos`.
Priorizar P0/P1/P2. Entregar plan implementable (componentes, clases Tailwind, estados).
