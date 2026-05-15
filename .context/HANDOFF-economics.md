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
- **`economics/municipio_lookup.py`** (NACIONAL 2026-05-15): carga
  `data/cfe_divisiones_a064_2018.csv` con 2,207 filas verificadas
  contra A/064/2018 (32 estados, 17 divisiones). Expone:
  - enum `TariffDivision` con las 17 divisiones del Anexo Único
  - `lookup_divisions(estado, municipio)` → list[TariffDivision]
  - `has_blanket_coverage(estado)` → divisiones con "Todos los munis"
  - `infer_by_temperature(temp_min_verano_c)` → TariffCategory legacy
  - Normalización (acentos, mayúsculas, aliases CDMX/EdoMex/NL)

## Cobertura CSV — 2026-05-15 (Deuda D completada)

**COBERTURA NACIONAL COMPLETA**: las 17 divisiones × 32 estados.
- 2,207 filas totales: 2,199 municipios explícitos + 8 entradas blanket
- 8 estados con "Todos los municipios":
  Baja California (T24), Baja California Sur (T25), Guerrero (T29/Centro Sur),
  Morelos (T29/Centro Sur), Chihuahua (T34), Durango (T34),
  Yucatán (T36/Peninsular), Quintana Roo (T36/Peninsular)
- Todos los rangos de líneas trazables a /tmp/anexo_a064.txt (grep -n verificado)
- `data/cfe_divisiones_a064_2018.csv` regenerado con script idempotente

## Decisiones clave

- **Regla absoluta: no inventar precios ni asignaciones.** Toda fila del CSV
  trazable a tabla específica del A/064/2018 (columna `fuente`).
- **Distinción conceptual**: el A/064/2018 mapea municipio → división tarifaria
  (17 divisiones), NO directamente a categoría térmica 1/1A–1F.
- `parse_block_text` filtra encabezados de página (artefactos de paginación PDF)
  con `_PAGE_HEADER_RE` para evitar que "Anexo Único del A/064/2018" aparezca
  como municipio en bloques multi-página (ej. Oaxaca Sureste ~570 municipios).
- `raw_filter` aplica sólo al INICIO de cada renglón para evitar borrar
  municipios homónimos al estado (ej. "Zacatecas" ciudad en lista de Zacatecas).
- OCR fixes documentados en `OCR_FIXES`: "Útil"→"Átil" (Sonora), "edro"→"San Pedro"
  (Oaxaca Sureste línea 2319 — "San , edro Comitancillo").
- `pyproject.toml` ahora tiene `pythonpath = ["src"]` en pytest para que tests
  del worktree usen la versión local (no la instalada desde main project).

## Tests

```bash
pytest tests/unit/test_municipio_lookup.py -v   # 141 tests, 100% cobertura
pytest tests/unit/ -q                            # 250 tests, todos pasan
ruff check src/ tests/ scripts/                  # sin warnings
```

## Capacidades NO disponibles

- **Mapeo municipio → categoría térmica 1A–1F**: NO está en A/064.
  Necesitaríamos A/058/2018 u otra fuente. `infer_by_temperature` es fallback.
- **NPV / IRR / leasing**: out-of-scope plan original.
- **Net metering CFE real con caps**: kWh anual conservador por ahora.

## Próximos pasos del área

- **Buscar fuente oficial para 1A–1F por municipio** (probable A/058/2018)
- **Integrar DAC umbral móvil 12 meses**; actualizar JSON mensualmente
- **Considerar mapeo INEGI 2,469 oficial** para validar municipios no listados
