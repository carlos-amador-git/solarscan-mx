# Datos CFE pendientes — bloqueador para Fase 5b

**Fecha:** 2026-04-27
**Contexto:** la estructura tarifaria existe en código (`economics/cfe_tariffs.py`).
Falta INYECTAR datos oficiales para que el endpoint `/estimate` calcule ahorros.

---

## Datos requeridos

| Dato | Estado | Fuente oficial | Disponibilidad |
|---|---|---|---|
| Cifras MXN/kWh por categoría y mes | ❌ pendiente | Acuerdos CRE mensuales (DOF) | PDF, no CSV |
| Mapeo municipio → categoría tarifaria | ❌ pendiente | Anexo Único Acuerdo A/064/2018 | PDF largo en DOF |
| Cargo mínimo 25 kWh (vigente desde ene-2026) | ❌ pendiente | Acuerdo CRE 2026 | PDF DOF |
| Factor de ajuste mensual 1.00311 (2026) | ❌ pendiente | Acuerdo CFE enero 2026 | PDF DOF |
| Subsidio de verano abr–oct | ✅ regla conocida (no hay cifra) | CFE | n/a |
| Umbrales DAC (kWh/mes) | ✅ confirmados en código | A/064/2018 | corregido en `climate_zones.py` |
| Consumo histórico por municipio | ✅ disponible | datos.gob.mx — "Usuarios y consumo eléctrico por municipio" | CSV abierto |

---

## Por qué no se hardcodea desde blogs

Encontré cifras aproximadas en blogs (Solar Panel Cancún, Leasol, ecoflow,
appcfecontigo) pero **NO son fuente oficial**. Aplica la regla "no inventar
datos" — si los hardcodeo, envejecen sin trazabilidad y producen ahorros falsos
en el response del API.

---

## Caminos posibles (decisión pendiente)

### Opción A — Scraping del portal CFE (esfuerzo medio)
- URL: `https://app.cfe.mx/Aplicaciones/CCFE/Tarifas/TarifasCRECasa/Tarifas/Tarifa1.aspx`
  (idem para 1A–1F, DAC). Página HTML con tabla de cargos por mes.
- Pro: oficial; permite job mensual automatizado; cifras MXN/kWh por categoría.
- Contra: estructura ASPX puede cambiar; requiere mantenimiento.
- Esfuerzo: ~1 día (BeautifulSoup + tests).

### Opción B — Parsing del PDF del Anexo A/064/2018 (necesario para municipios)
- URL: `https://app.cfe.mx/Aplicaciones/CCFE/Tarifas/TarifasCRENegocio/Acuerdos/DescargaAcuerdo.aspx?id=31&anio=2019&idCliente=2&tipo=CRE`
- Pro: única fuente del mapeo municipio → categoría.
- Contra: PDF complejo, requiere `pdfplumber` o `tabula`; tablas con merges
  y notas al pie; muy frágil.
- Esfuerzo: ~2–3 días (PDF parser + validación contra subset conocido).

### Opción C — Comprar dataset privado consolidado
- Proveedores: Bright, evolución del tema, distribuidores PV.
- Pro: ahorra trabajo de parsing; mantenimiento incluido.
- Contra: costo recurrente; licencia.
- Esfuerzo: 0 técnico, # comercial.

### Opción D — MVP sin cifras CFE; pedir factura al usuario
- Pedir al usuario su categoría tarifaria + consumo bimestral (como ya hace
  CFEcontigo y la mayoría de simuladores).
- Pro: cero dependencia de datos oficiales; el usuario tiene el dato exacto.
- Contra: fricción UX; el "potencial" no se calcula sin input del usuario.
- Esfuerzo: 0 backend; sí UI nuevo.

---

## Recomendación tentativa (sujeta a revisión)

Para MVP corto: **Opción D** (pedir al usuario su tarifa + consumo).
Para producción: **A + B** (scraping mensual + dataset municipios cargado una vez).

No tomo decisión yo solo — la asignación municipio→tarifa es regulatoria
y conviene que la valide alguien con experiencia CFE antes de comprometernos
a un parser de PDF.

---

## Estado actual del código

- `cfe_tariffs.py`: estructura completa (TariffSchedule escalonado + IVA + cargo fijo + DAC enum). Acepta datos inyectados, no hardcodea.
- `climate_zones.py`: 7 municipios MVP confirmados manualmente (Nicolás Romero T1, Mérida T1C, Tijuana T1A, Hermosillo T1F, Monterrey T1C, Cancún T1C, Iztapalapa T1). Bug de unidades corregido (mensual, no bimestral).
- Endpoint `/estimate`: marca disclaimer "Cálculo CFE pendiente de mapeo municipio → tarifa (Fase 5b)".
- Test suite: pasa con esquemas de prueba etiquetados como "NO refleja cifras oficiales".
