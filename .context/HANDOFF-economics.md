# HANDOFF — Economics (Tarifas CFE)
**Área:** cálculo de ahorro CFE doméstico | **Última actualización:** 2026-05-15

## Capacidades del módulo

- **`economics/cfe_tariffs.py`**: enum `TariffCategory` (1, 1A–1F, DAC),
  dataclasses `TariffBlock` y `TariffSchedule`, `calculate_bill_mxn()`
  con bloques escalonados + IVA, `annual_savings_mxn()` neto simple
- **`economics/tariff_loader.py`**: carga `cfe_tariffs_YYYY_MES.json`
  oficial scrapeado de app.cfe.mx, lo convierte a `TariffSchedule` por
  categoría/temporada, soporta DAC regional (BC/BCS estacional)
- **`economics/billing.py`**: orquesta `annual_savings_with_pv_mxn()` —
  llama tariff_loader + cfe_tariffs según categoría + season actual
- **`economics/climate_zones.py`** (legacy): 7 municipios in-memory con
  categoría térmica 1/1A–1F. Superseded por `municipio_lookup` para
  consultas nuevas; sólo se mantiene por compat con código existente
- **`economics/municipio_lookup.py`** (REWRITE 2026-05-15): carga
  `data/cfe_divisiones_a064_2018.csv` con asignaciones VERIFICADAS
  contra el Acuerdo CRE A/064/2018 (Anexo Único). Expone:
  - enum `TariffDivision` con las 17 divisiones del Anexo Único
  - `lookup_divisions(estado, municipio)` → list[TariffDivision]
    (puede ser >1, p.ej. alcaldías de CDMX en VM Sur/Centro/Norte)
  - `has_blanket_coverage(estado)` → divisiones con "Todos los munis"
  - `infer_by_temperature(temp_min_verano_c)` → TariffCategory legacy
  - Normalización (acentos, mayúsculas, aliases CDMX/EdoMex/NL)

## Decisiones clave

- **Regla absoluta: no inventar precios ni asignaciones tarifarias.** Toda
  fila del CSV debe ser trazable a una tabla específica del A/064/2018
  (columna `fuente` apunta a página y número de tabla).
- **Distinción conceptual importante** (descubierta 2026-05-15):
  el A/064/2018 mapea municipio → **división tarifaria** (17 divisiones
  geográficas), NO directamente a categoría térmica 1/1A–1F. La asignación
  por categoría térmica vive en acuerdos previos (probable A/058/2018 de
  transición) que aún no integramos.
- Por eso `municipio_lookup` expone DOS conceptos separados:
  - `TariffDivision` (datos oficiales del A/064 — verificables textualmente)
  - `TariffCategory` 1/1A–1F (vía heurística de temperatura — regla CFE
    publicada, aplicable independientemente del municipio)
- Cobertura v1 del CSV: CDMX (16 alcaldías), Estado de México (83 entries
  con duplicados por estar en VM Sur/Centro/Norte), Yucatán (blanket
  "Todos los municipios" → Peninsular), Sonora (72 munis en Noroeste + BCS),
  Nuevo León (51 munis en Golfo Norte)
- **Verano CFE = abril–octubre** (7 meses) — sólo aplica a 1A–1F.
  Tarifa 1 y DAC son anuales
- 2026-05-08: pivote XML CFDI cubre el caso ideal (XML trae `TarifaSICOM`
  directo). `municipio_lookup` es **fallback** para usuarios sin XML

## Capacidades NO disponibles

- **Mapeo INEGI completo 2,469 municipios**: diferido a P3.5. v1 cubre
  5 estados piloto. Para usuarios fuera: la UI manual les pide categoría
  directamente; opcionalmente se puede ofrecer heurística temperatura
- **Mapeo municipio → categoría térmica 1A–1F**: NO está en A/064.
  Necesitaríamos A/058/2018 u otra fuente oficial. Tarea pendiente.
- **NPV / IRR / leasing**: out-of-scope explícito plan original (P3.2)
- **Net metering CFE real con caps**: usamos neteo kWh anual conservador.
  Refinamiento esperado cuando integremos OXXO/CFE billing detallado
- **Tablas 24, 26-32, 34-37 del A/064**: parser preparado pero sin bloques
  cargados (cubrirán las otras 12 divisiones cuando se necesiten)

## Tests y cómo correrlos

```bash
pytest tests/unit/test_cfe_tariffs.py -v
pytest tests/unit/test_tariff_loader.py -v
pytest tests/unit/test_billing.py -v
pytest tests/unit/test_municipio_lookup.py -v   # 62 tests, todos verificables
```

Cobertura: cfe_tariffs >95%, billing >90%, tariff_loader >90%,
**municipio_lookup 100%**.

## Próximos pasos del área

- **Buscar fuente oficial para 1A–1F por municipio** (probable Acuerdo CRE
  A/058/2018 — Anexo de transición). Mientras tanto, el usuario debe
  proveer su categoría manualmente o vía XML CFDI
- **P3.5 (diferido)**: ampliar cobertura a las 17 divisiones completas
  (~2,469 municipios). El parser está listo, sólo faltan bloques de
  línea-rango por tabla
- **Futuro**: integrar DAC umbral móvil 12 meses; actualizar
  `cfe_tariffs_YYYY_mes.json` mensualmente
