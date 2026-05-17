# PLAN — Sprint G "UX Overhaul" (2026-05-17)

**Origen:** diagnóstico Gemini + observaciones CEO (Marx) sobre el mapa
y la posibilidad de portar features de `agrorentable-geosuite`.

**Objetivo:** pasar de "Panel de Configuración técnica" a "Herramienta
de Consultoría guiada", siguiendo los 4 ejes del diagnóstico Gemini
(Fricción, Contexto, Jerarquía, Asistencia) + 2 features de agrorentable
(consulta de localidades MX y dibujo de área con cálculo automático).

**Predecesor:** `archive/PLAN-2026-05-16-eval-experto.md`.

---

## Diagnóstico consolidado

### Problemas detectados (Gemini + Marx)

1. **Mapa** — sin cap de zoom (escapable al mundo), sin capa satelital,
   sin búsqueda por dirección, sin contexto del techo del usuario.
2. **Jerga técnica** — "Azimut 180° desde N" indescifrable para
   residencial; sin brújula visual, sin botón "auto-optimizar", sin
   tooltips.
3. **"Usar mi recibo"** — atajo de oro escondido como botón pequeño al
   final; debería ser fast-track up-front.
4. **Inputs sueltos** — todos los campos compiten por igual; falta
   agrupación en 3 zonas (Ubicación / Sistema / CFE).
5. **Sin feedback en tiempo real** — el usuario llena a ciegas, no ve
   cómo cada parámetro afecta su ahorro.
6. **UI fría** — gris/blanco neutro; no comunica energía solar.
7. **Sin validación visual proactiva** — coordenadas fuera de MX solo
   se detectan al estimar.

### Reutilizable desde agrorentable-geosuite

- `LocationMap.tsx` + `SafeEditControl.tsx` + `leafletDrawSpanish.ts` —
  patrón leaflet-draw para dibujar polígonos.
- `WizardStepLocation.tsx` — cascada Estado→Municipio (no portamos el
  cliente Django; reescribimos endpoints en FastAPI).
- Librerías: `leaflet-draw`, `@turf/area`, `@turf/boolean-point-in-polygon`.

### Constraint clave

- **Bundle home ≤ 190 kB** (actualmente 184 kB → solo 6 kB de margen).
  Cualquier feature pesada (leaflet-draw ~35 kB) debe ser **lazy-load**
  detrás de un toggle, no en el bundle inicial.
- **$0/mes infra** — no agregamos BD persistente, no APIs de pago.
- **Sin backend nuevo** — FastAPI sigue stateless; localidades vía
  CSV embebido en `data/`.

---

## Sprints G — 6 sprints, ~14h total

Loop de verificación entre cada uno: `pytest` + `npm test` + `npm run lint`
+ `npm run build` + bundle ≤190 kB + commit + push + CI 5/5 verde
antes de avanzar al siguiente.

### G1 — Mapa: satelital + zoom cap + escala (1h)

**Cambios en `LocationMap.tsx`:**
- Tile layer dual: **Esri World Imagery** (satelital, sin API key,
  atribución obligatoria) + OSM como fallback.
- Toggle "Satelital / Calles" via shadcn `Select` pequeño en esquina.
- `minZoom: 5` (bbox MX completo visible), `maxZoom: 19`.
- `maxBounds: [[14.5, -118.4], [32.7, -86.7]]` (bbox MX continental,
  ya documentado en `bbox.py`).
- `maxBoundsViscosity: 1.0` — no se puede arrastrar fuera de MX.
- Añadir `<ScaleControl position="bottomleft" />`.
- Activar `scrollWheelZoom={true}` (estaba off).

**Tests:** 2 Vitest (toggle satelital, scale control presente).

**Bundle:** +0 kB (mismo Leaflet, distinto tile).

### G2 — Búsqueda de localidad (cascada + autocompletado) (3h)

**Backend — nuevo módulo `solarscan_mx.geo.localities`:**
- Cargar CSV embebido `data/inegi_municipios_2024.csv` (32 estados
  + 2,469 municipios + centroide lat/lon + INEGI key). ~80 KB
  gzipped, descarga única en setup.
- 3 endpoints FastAPI:
  - `GET /v1/geo/states` → lista 32 estados.
  - `GET /v1/geo/municipalities?state={id}` → municipios filtrados.
  - `GET /v1/geo/search?q={text}` → fuzzy match (rapidfuzz) sobre
    "Municipio, Estado", devuelve top 10 con centroide.
- Cacheado en memoria (no I/O por request).

**Frontend — nuevo componente `LocationSearch`:**
- Input con autocompletado debounced 300ms.
- Resultados dropdown: "Iztapalapa, Ciudad de México"
- Selección → `setLat/setLon` + `MapWrapper` recentra zoom 14.
- Cascada alternativa: 2 `Select` (Estado → Municipio) para usuarios
  que prefieren menú.
- Reemplaza el preset hardcoded "Nicolás Romero" actual.

**Tests:** pytest endpoint (4 tests) + Vitest componente (3 tests).

**Bundle:** +3 kB (componente + cliente API). El CSV NO va al bundle —
se sirve por API.

### G3 — Dibujo de área + paneles auto (4h)

**Lazy-load de leaflet-draw:**
- Botón "Dibujar área de techo" dentro del mapa.
- Click → dynamic import de `leaflet-draw` (~35 kB) + Turf.
- Skill: usuario dibuja polígono sobre satelital → `@turf/area` →
  área en m².
- Sugerencia automática: "Esta área soporta ~X paneles (~Y kWp)"
  basado en 6 m²/kWp panel 400W moderno.
- Botón "Aplicar a Capacidad" → setea `capacity` automáticamente.

**Validación:**
- `@turf/boolean-point-in-polygon` con bbox MX simplificado para
  rechazar polígonos fuera de MX (toast amarillo).
- Persistencia: GeoJSON en React state (sin backend), igual que
  LeadForm pattern.

**Localización:**
- Toolbar leaflet-draw en español usando `leafletDrawSpanish.ts`
  (portado de agrorentable).

**Tests:** Vitest (cálculo área, recomendación kWp), E2E Playwright
(dibujo manual + verificar capacity actualizado).

**Bundle:** +0 inicial (lazy), +35 kB on-demand al activar dibujo.

### G4 — Asistencia técnica: brújula + tooltips + auto-optimizar (2h)

**Brújula azimuth:**
- Componente `AzimuthCompass` SVG inline (cero deps).
- Aguja rota según `azimuth` value.
- Labels N/E/S/O en cardinales.
- Click en un cardinal → setea azimuth (0/90/180/270).
- ~50 líneas SVG, +1 kB bundle.

**Tooltips explicativos:**
- Iconos `HelpCircle` (lucide) junto a Azimut, Inclinación, Capacidad.
- Tooltip nativo (`title` attribute para a11y) + popover shadcn
  opcional. Texto traducido EN/ES.

**Botón "Auto-optimizar":**
- `tilt = round(abs(lat) - 5)` (regla NREL para hemisferio norte).
- `azimuth = 180` (sur).
- Pre-render un mini-diagrama del techo orientado al sur.

**Tests:** Vitest (compass renders SVG, auto-optimize sets values).

**Bundle:** +2 kB.

### G5 — Layout + agrupación + recibo up-front (3h)

**Reorganización del form en 3 cards:**

```
┌─ Ubicación ────────────────────┐
│  LocationSearch (G2)            │
│  Mapa con drawing (G3)          │
│  Lat/Lon (read-only generados)  │
└─────────────────────────────────┘

┌─ Sistema solar ────────────────┐
│  Capacidad + AzimuthCompass     │
│  Inclinación + Auto-optimizar   │
└─────────────────────────────────┘

┌─ Consumo CFE ──────────────────┐
│  ⭐ "Usar mi recibo CFE" (CTA)  │
│       o cargar consumo manual   │
└─────────────────────────────────┘
```

- "Usar mi recibo" sube de botón ghost pequeño a **CTA primary** con
  iconografía + descripción ("Calcula tu ahorro real con tu recibo").
- Cards collapsibles después de completar (chevron) para reducir scroll.
- Inputs numéricos cortos en grid 2-3 cols (no 1 col 100% width).

**Sticky preview chip:**
- Mientras edita: badge fijo abajo-derecha con "~$X,XXX MXN/año
  ahorro estimado" actualizado en cliente (cálculo aproximado sin
  llamar API, usando heurística pvwatts simplificada).
- Cuando estima de verdad: el chip desaparece y aparece la card
  completa de resultados.

**Tests:** E2E Playwright actualizado (`full-flow.spec.ts`) +
Vitest layout.

**Bundle:** +2 kB.

### G6 — Polish (1h)

- Validación visual: si `lat/lon` fuera de MX, toast amarillo +
  borde rojo en inputs.
- Skeleton screens en lugar de "Calculando..." (shadcn skeleton).
- Sombras más suaves (`shadow-sm` → `shadow-xs` en cards).
- Acento color: emerald + amber para CTA solares.
- Confirmar bundle ≤190 kB.

**Tests:** Vitest validación visual.

**Bundle:** +0 kB (puro CSS).

---

## Bundle accounting

| Sprint | Δ inicial | Δ on-demand |
|--------|----------:|------------:|
| G1     | +0 kB     | 0           |
| G2     | +3 kB     | 0           |
| G3     | +0 kB     | +35 kB lazy |
| G4     | +2 kB     | 0           |
| G5     | +2 kB     | 0           |
| G6     | +0 kB     | 0           |
| **Total** | **+7 kB** | **+35 kB lazy** |

Bundle final esperado: **184 → 191 kB**. Si excede 190, lazy-load
parcial del Select cascada o de la brújula SVG. **Si excede 200 kB,
pausar y discutir con CEO.**

---

## Métricas objetivo (cierre Sprint G completo)

- Python tests: **477 → ~485** (endpoints geo)
- Vitest: **44 → ~55**
- E2E: **16 → ~18**
- Bundle home: **184 → ≤190 kB** (estrecho)
- Lighthouse mobile a11y: **100 mantenido**
- Lighthouse mobile bp/seo: **≥95 mantenido**
- CI 5/5 verde en cada push

---

## Pausa condicional

- Tests rojos no resolubles.
- Bundle >200 kB sin opción de lazy.
- Decisión arquitectónica nueva (e.g. agregar BD persistente, OAuth).
- INEGI dataset municipios no disponible offline (fallback: scraping
  documentado solo).
- React-leaflet 5.x incompatible con leaflet-draw (fallback:
  implementación manual via L.Control.Draw, ya conocida en agrorentable).

---

## Datos pendientes de Marx (NO bloqueantes para empezar G1)

Necesito tu OK para empezar. Cuando lo tengas:
1. ¿Empiezo en `main` o creo branch `sprint-g-ux-overhaul-2026-05-17`?
2. ¿Mergeo cada sprint con `--no-ff` al cerrar el bloque, o cada
   sprint individual via PR?
3. ¿OK con dependencias nuevas npm: `leaflet-draw`, `@turf/area`,
   `@turf/boolean-point-in-polygon`? (todas open-source MIT, ~40 kB
   combinado tras tree-shake lazy).
