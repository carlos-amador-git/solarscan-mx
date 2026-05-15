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

## ACTIVO · 2026-04-27 · Datos CFE oficiales (tarifas MXN/kWh + mapeo municipios)

**Bloqueador:** no existe CSV/API oficial descargable de:
1. Cifras MXN/kWh por categoría y mes
2. Mapeo municipio → categoría tarifaria (1, 1A–1F)

Ambos datos viven en PDFs del DOF (Acuerdo CRE A/064/2018 + acuerdos mensuales).
Cifras de blogs (Solar Panel Cancún, Leasol, ecoflow) no se cargan por ser
no-oficiales (regla "no inventar datos").

**Detalles completos y caminos posibles:** `.context/DATOS-CFE-PENDIENTES.md`

**Decisión pendiente del CEO:**
- A: scraping portal CFE (~1 día, oficial, mantenimiento mensual)
- B: parsing PDF DOF para municipios (~2–3 días, frágil)
- C: comprar dataset privado consolidado (cero técnico, costo)
- D: MVP pidiendo factura al usuario (cero dependencia, fricción UX)

**Estado del código:** `cfe_tariffs.py` y `climate_zones.py` aceptan datos
inyectados — la estructura está lista, falta la fuente. Bug de unidades en
DAC threshold corregido (mensual, no bimestral).
