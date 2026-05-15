# Instrucción para el agente Claude del navegador (panel lateral en app.cfe.mx)

## Contexto
Logueado como Juliana1950 en app.cfe.mx → Mi Espacio.
Servicio principal: **567200201787** (Verdines 50, Loma del Río, Nicolás Romero, MEX).
La tabla CFECONTIGO muestra 4 recibos visibles, pero el menú lateral tiene "Inicio Consultar Recibo" y "Administrar mis recibos" — probablemente con histórico más profundo.
Los recibos están disponibles en **XML (CFDI 4.0 del SAT)** y PDF. Preferimos XML: es estructurado, sin OCR.

## Cómo usar
Pega el bloque entre `⬇️` y `⬆️` en el chat del Claude del panel lateral (Sonnet 4.6 con navegación activa, modo "Actuar sin preguntar"). No edites nada.

---

## ⬇️ PEGAR EN CLAUDE BROWSER ⬇️

Trabaja sobre la pestaña actual: app.cfe.mx Mi Espacio, servicio 567200201787 (Juliana1950).

OBJETIVO: devolverme UN solo JSON consolidado con el schema indicado abajo, usando los datos REALES del recibo más reciente (MAR 2026) y un historial de hasta 6 bimestres.

PASOS:
1. Explora la página actual y los enlaces "Inicio Consultar Recibo", "Administrar mis recibos", y la tabla "MI ESPACIO CFECONTIGO". Reporta brevemente cuántos bimestres están disponibles en total para este servicio (puede haber más de los 4 visibles).
2. Para los hasta 6 bimestres MÁS RECIENTES (MAR 2026 hacia atrás), prioriza descargar/abrir el **XML** (CFDI). Solo cae al PDF si el XML no abre, no parsea, o no contiene los datos requeridos.
   - El XML CFDI suele traer: emisor (CFE), receptor, conceptos con descripción tipo "Energía consumida ... kWh", importes, periodo, y a veces complementos.
   - El kWh consumido del bimestre suele estar en uno de los `<cfdi:Concepto>` (descripción "ENERGIA" o "CONSUMO") o en su `Cantidad`.
   - El monto total del bimestre = `<cfdi:Comprobante Total="...">`.
   - El período facturado puede aparecer como texto en una descripción o addenda.
3. La tarifa (categoría 1, 1A, 1B, 1C, 1D, 1E, 1F, DAC) y la dirección posiblemente NO estén en el XML — para esos campos sí lee el PDF más reciente o la propia página HTML del recibo.
4. Consolida todo en UN solo JSON con la estructura exacta de abajo.

REGLAS DURAS:
- Solo dominios residenciales (1/1A/1B/1C/1D/1E/1F/DAC). Si detectas comercial/industrial, devuelve missing_fields=["NOT_DOMESTIC"] y explica en notes.
- NO inventes datos. Campo no encontrado → null + nombre del campo en missing_fields.
- Fechas en ISO YYYY-MM-DD.
- tariff_category_confidence:
    "high" = aparece literal en recibo/página
    "medium" = deducida de bloques de cobro o subsidios
    "low" = solo asumida por zona
- consumption_history: MÁS RECIENTE PRIMERO. period_label ej. "MAR 2026" → year=2026, month_end=3. Hasta 6 entradas.
- Si para un bimestre obtienes el monto del XML pero no los kWh (porque no están desglosados), pon kwh=null y deja amount_mxn con el real. NO calcules kWh dividiendo monto/tarifa.

ESTRUCTURA DE SALIDA (responde SOLO el JSON, sin texto, sin markdown fences):

{
  "service_number": "567200201787",
  "address_raw": "...",
  "municipality": "NICOLAS ROMERO",
  "state": "MEX",
  "tariff_category": "1",
  "tariff_category_confidence": "high|medium|low",
  "current_period_start": "YYYY-MM-DD",
  "current_period_end": "YYYY-MM-DD",
  "current_period_kwh": 0.0,
  "current_period_amount_mxn": 0.0,
  "consumption_history": [
    {"period_label": "MAR 2026", "year": 2026, "month_end": 3, "kwh": 0.0, "amount_mxn": 0.0}
  ],
  "missing_fields": [],
  "notes": "Fuente XML CFDI: <bimestres>. Fuente PDF: <bimestres>. Total bimestres disponibles en histórico: <N>."
}

ANTES DEL JSON FINAL: dame UN párrafo corto (3-5 líneas) explicando qué encontraste en el histórico (cuántos bimestres totales hay), qué fuente usaste para cada campo, y cualquier dato raro. Luego deja una línea en blanco y SOLO entonces el JSON puro.

## ⬆️ FIN ⬆️
