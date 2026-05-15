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
- **`economics/climate_zones.py`**: 7 municipios legacy in-memory
  (Hermosillo→1F, Mérida→1C, etc.) — superseded por municipio_lookup
- **`economics/municipio_lookup.py`** (NUEVO 2026-05-15): carga
  `data/cfe_zona_tarifaria_municipios_v1.csv` con **73 municipios de 5
  estados piloto** (CDMX, México, Yucatán, Sonora, NL); expone
  `lookup_municipio(estado, municipio)` con normalización acentos +
  aliases (CDMX/DF, EdoMex, NL); `infer_by_temperature()` heurística oficial CFE

## Decisiones clave

- **No inventar precios** — `cfe_tariffs.py` exige inyección desde JSON
  oficial. Dataset 2026-abril en `data/cfe_tariffs_2026_abril.json` con
  URLs fuente y `iva_included=false`
- **Verano CFE = abril–octubre** (7 meses) — solo aplica a 1A–1F.
  Tarifa 1 y DAC son anuales. `current_season_for_month()` en tariff_loader
- **Mapeo municipios cubierto por dos caminos**:
  1. **XML CFDI** trae `TarifaSICOM` directo (camino principal post-pivote)
  2. **Lookup CSV + temperatura** (camino fallback, manual UI o usuarios sin XML)
- 2026-05-15: el CSV marca cada asignación con columna `fuente`. Valores
  oficiales de Acuerdo CRE A/064/2018 vs `estimado_temperatura_smn` para
  municipios secundarios. Cobertura: CDMX 16, EdoMex 18, Yuc 11, Sonora
  14, NL 14

## Capacidades NO disponibles

- **Mapeo INEGI completo 2,469 municipios**: diferido a P3.5. Cubierto solo
  los 5 estados piloto. Para usuarios fuera de éstos: heurística
  temperatura o lookup manual (UI form)
- **NPV / IRR / leasing**: out-of-scope explícito plan original (P3.2)
- **Net metering CFE real con caps**: usamos neteo kWh anual conservador.
  Refinamiento esperado cuando integremos OXXO/CFE billing detallado

## Tests y cómo correrlos

```bash
pytest tests/unit/test_cfe_tariffs.py -v
pytest tests/unit/test_tariff_loader.py -v
pytest tests/unit/test_billing.py -v
pytest tests/unit/test_municipio_lookup.py -v   # 33 tests, cov 100%
```

Cobertura módulos económicos: cfe_tariffs >95%, billing >90%,
tariff_loader >90%, municipio_lookup **100%**.

## Próximos pasos del área

- **Sprint 5A ✅ cerrado** (P1.1): mapeo 5 estados piloto + heurística
- **P3.5 (diferido)**: mapeo INEGI completo 2,469 municipios — requiere
  parsing PDF DOF o scraping CFE portal mensual
- **Futuro**: integrar DAC umbral móvil 12 meses (hoy es threshold simple
  por categoría); actualizar `cfe_tariffs_2026_mes.json` mensualmente
