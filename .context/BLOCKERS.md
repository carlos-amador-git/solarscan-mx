# BLOCKERS — solarscan-mx

## ACTIVO · 2026-04-27 · Revisión modelos PV por experto humano

**Bloqueador:** sesgo de +13% (CDMX/Mérida) y +33% (Tijuana) entre el motor local
pvlib.ModelChain y PVGIS server-side. Magnitud lo suficientemente grande para
exigir revisión por experto en física fotovoltaica antes de elegir motor de
producción.

**Decisión pendiente:** ¿pipeline pvlib local vs PVGIS server-side vs híbrido?

**Detalles completos:** `.context/REVISION-MODELOS-PV.md`

**Por qué pausa:** Marx pidió no comprometer el motor sin revisión técnica
externa. Aplicamos protocolo "Semáforo de Capacidad" → AMARILLO → CEO decide
con apoyo experto.

**Estado del código mientras se resuelve:**
- Ambos motores coexisten en `src/solarscan_mx/pv_calculation/`.
- API sigue usando `pvwatts_chain.py` (local) con disclaimer pendiente.
- Tests E2E de latitud no fallan (kWh varía con clima — ese sí está validado).

**Quién desbloquea:** experto PV designado por Marx + entrega de diagnóstico
recomendando motor + (idealmente) ground truth de facturas CFE.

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
