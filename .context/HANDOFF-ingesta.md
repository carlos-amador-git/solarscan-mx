# HANDOFF — Ingesta CFE
**Área:** ingesta de recibos / XML CFDI | **Última actualización:** 2026-05-08

## Capacidades del módulo

- **Parsea XML CFDI** de recibos CFE doméstico, agnóstico a versión (3.3 y 4.0)
- **Multi-bimestre**: hasta 6 XMLs en una petición → consolida historial
- **Filtro inteligente del kWh anual**: excluye bimestres acumulados (días > 65)
  o estimados (`ESTIMACION ≠ 0`) que distorsionan el promedio
- **100% local**: usa `xml.etree` de stdlib. Cero red, cero LLM, cero secrets
- **Privacy LFPDPPP**: redacta RFC en notes; XMLs en memoria, no se persisten
- **Endpoint**: `POST /ingest/cfe-xml` (multi-file)

## Decisiones clave

- 2026-05-08: pivote de extractor LLM a parser XML local. Razones: (1) regla
  "no APIs de pago" del CEO, (2) XML expone TODOS los campos necesarios más
  limpios que el PDF. Detalle: `DECISIONS.md`.
- 2026-05-08: cap 6 XMLs (1 año bimestral). Datos reales (n=3 cuentas) muestran
  que más historial no aporta significativamente al estimate anual filtrado.
- 2026-05-08: mapeo `TarifaSICOM` → tariff_category cubre todas las cat. dom.
  excepto DAC (DAC se identifica por nombre en otro campo). Pendiente: cubrir
  caso DAC explícitamente en P0.8 (formulario manual).

## Capacidades NO disponibles

- **PDF/imagen**: borrado el extractor LLM. Para usuarios que solo tienen PDF
  o foto del recibo, P0.8 (formulario manual) será la salida.
- **Persistencia**: XMLs nunca tocan disco/DB. Si una integración futura
  requiere historial, debe guardarse el JSON resultante (no el XML).

## Tests y cómo correrlos

```bash
cd /Users/Marx/Projects/solarscan-mx
source .venv/bin/activate
pytest tests/integration/test_ingestion.py --cov=solarscan_mx.ingestion -v
```

- 33 tests del parser + endpoint + cadena → /estimate
- Cobertura: 98% cfdi_parser, 100% privacy, 93% schemas
- Fixtures sintéticas en el propio test file (deterministas)
- Fixture real `tests/fixtures/cfdi/cfdi_c1_mar2026.xml` (gitignored, PII)
  — si no existe, los tests con marca `skipif` se saltan

## Próximos pasos del área

- **P0.7** (1.5 h): test que verifica zero disk writes durante request
- **P0.8** (2 h): formulario manual `/ingest/cfe-manual` para usuarios sin XML
- **futuro**: si CFE cambia el schema de la addenda, agregar tests de regresión
  con XMLs de versiones anteriores guardados como fixtures
