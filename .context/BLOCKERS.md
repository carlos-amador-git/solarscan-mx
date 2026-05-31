# BLOCKERS — solarscan-mx

## ATENUADO · abierto 2026-04-27 · actualizado 2026-05-31 · Revisión modelos PV

**Bloqueador original:** sesgo de +13% (CDMX/Mérida) y +33% (Tijuana) entre el
motor local pvlib.ModelChain y PVGIS server-side. Magnitud suficiente para
exigir revisión por experto en física fotovoltaica antes de comprometer el
motor de producción.

**Estado a 2026-05-31 (lo que cambió):**
- El sesgo de **Tijuana (+30%) fue refutado empíricamente**: NO se debe ni a
  transposition ni al temp model. Se mantiene `haydavies` como default; cambios
  mayores requieren experto PV. (Ver memoria `project_tijuana_bias_multifactorial`
  y `.context/TIJUANA-GAP-INVESTIGATION.md`.)
- La arquitectura **ya no obliga a elegir un solo motor**: la API
  (`api/main.py`) corre **ambos** — `pvwatts_chain` (instrumented) como primario
  y `pvgis_server` para comparación lado a lado en la respuesta.
- Audit full v2 (2026-05-23) calificó Correctitud Técnica 23/25 con esta
  arquitectura → no es bloqueante para producción.

**Lo que sigue pendiente (por qué no se cierra del todo):**
- Marx pidió no comprometer el motor sin revisión técnica externa. Esa
  validación por experto PV + ground truth de facturas CFE **aún no ocurre**.
- `pvgis_server.py` no devuelve `monthly_kwh` (solo `pvwatts_chain`), así que la
  comparación mensual entre motores todavía no es posible (ver N1 en PLAN).

**Decisión pendiente formal:** ¿se declara `pvwatts_chain` instrumented como
motor de producción definitivo, o se mantiene el modo dual indefinidamente?
→ Semáforo AMARILLO. Decide el CEO; ya no bloquea features.

**Detalles:** `.context/REVISION-MODELOS-PV.md`, `.context/TIJUANA-GAP-INVESTIGATION.md`.

---

## CERRADO · 2026-05-15 · Datos CFE oficiales (tarifas MXN/kWh + mapeo municipios)

**Resolución:** se eligió **Camino D — pedir factura al usuario** + se cerró
el problema de mapeo municipio via Deuda D (CSV nacional A/064/2018).

### Punto 1: Cifras MXN/kWh por categoría y mes → cerrado por Sprint D1+D2

- **D1**: `CFEReceiptExtraction.derive_observed_mxn_per_kwh()` deriva la
  tarifa efectiva del usuario promediando `amount_mxn / kwh` sobre los
  bimestres limpios del recibo XML CFDI. Confidence levels: high (≥4
  bimestres limpios), medium (3), low (1-2), None (0).
- **D2**: `/estimate` acepta `observed_mxn_per_kwh` como override del
  dataset estático. Cuando se envía, economics usa tarifa plana
  (consumo × tarifa) en vez de bloques escalonados + verano/no-verano.
- **Fallback**: el dataset estático `data/cfe_tariffs_2026_abril.json`
  sigue disponible para usuarios sin factura (form manual sin amount_mxn).

**Trade-off documentado en `economics/billing.py::annual_savings_with_observed_rate`:**
- Ventaja: refleja lo que CFE realmente cobró, sin depender de un
  dataset que se desactualiza cada mes.
- Limitación: modelo plano no captura el salto DAC (si PV mueve al
  usuario fuera de DAC, el ahorro real será mayor que lo proyectado).

### Punto 2: Mapeo municipio → categoría tarifaria → cerrado por Deuda D

- `data/cfe_divisiones_a064_2018.csv`: 2,207 filas, 32 estados, 17
  divisiones, 8 blanket flags. Verificado textualmente contra el PDF
  del Acuerdo CRE A/064/2018 con grep -n line ranges.
- `municipio_lookup.py::lookup_divisions()` devuelve lista (un municipio
  puede aparecer en múltiples divisiones por restructuración interna).
- 141 tests parametrizados validan cada municipio del CSV.

### Por qué Camino D fue el correcto

Las otras 3 opciones tenían problemas operativos:
- **A (scraping CFE)**: requiere mantenimiento mensual; CFE puede
  cambiar el sitio en cualquier momento.
- **B (parsing DOF)**: PDFs frágiles, ya tuvimos que hacer OCR fixes.
- **C (dataset privado)**: costo recurrente, dependencia de proveedor.
- **D (factura usuario)** ✅: cero dependencia externa, datos auténticos
  por usuario, alinea con nuestro distintivo "datos reales del usuario".

**Referencias:** Sprints D1-D2 (commit pendiente), Deuda D (commit
c7e578c cherry-picked a 619ab4c).
