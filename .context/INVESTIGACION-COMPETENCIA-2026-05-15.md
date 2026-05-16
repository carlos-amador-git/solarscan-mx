# Investigación de competencia — solarscan-mx
**Fecha:** 2026-05-15 | **Alcance:** 10 competidores y referentes (6 MX, 4 internacionales)

## 1. Competidores mexicanos directos

### Solar Change MX (solarchange.mx)

Calculadora pública, gratuita, sin registro. Lead-gen puro.

Inputs que pide:
- Monto del recibo CFE en MXN
- Periodo (bimestral o mensual)
- Tarifa CFE explícita (las 8 domésticas y 4 de demanda comercial)

Outputs que entrega:
- Ahorro mensual
- Ahorro anual
- Pago mínimo con paneles

Cómo lo hace (declarado): "5.5h promedio sol en México, 25 años vida útil, 80-85% eficiencia". No revela motor PV ni fuentes.

Modelo de negocio: lead-gen, redirige a `/cotizacion` para form de contacto.

### Ecologic MX

Calculadora con flujo de venta integrado.

Inputs: número de servicio CFE (12 dígitos), datos de contacto.

Outputs: ahorro bimestral, número de paneles, valor del sistema, 4 opciones de pago:
1. Contado con 10% de descuento
2. Meses sin intereses 3/6/9
3. Suscripción "ecoswitch" 3/5/7 años (lease-to-own)
4. Financiamiento desde 10% de enganche, tasa 14%, plazos 1-7 años

Canal de contacto: WhatsApp directo.

Distintivo: las opciones de financiamiento explícitas. Conoce y aplica al activo depreciable desde el primer año.

### Solfium (solfium.com)

App móvil iOS/Android end-to-end. La plataforma más sofisticada en MX hoy.

Modelo de producto:
- Input simple: gasto bimestral promedio
- Cotización instantánea + 24/7 soporte humano via chat
- Financiamiento propio integrado
- Monitoreo realtime post-instalación
- Garantía 25 años

Métricas reportadas: +25,000 kW instalados, +450K toneladas CO2 reducidas. Series A USD$10M (Accion, ALIVE, BDC, LATAM Impact Fund).

Verticales: residencial, negocio, industria, corporativo. Es un ecosistema, no solo calculadora.

Distintivo principal: cobertura end-to-end (cotización → instalador → financiamiento → monitoreo) en una sola app.

### Bright (thinkbright.mx)

Pivoteó de B2C a B2B industrial puro.

+43 MW instalados, +6,000 clientes, +10 años de operación.

Productos: sistemas PV, BESS (almacenamiento de batería), PPA (compraventa de energía), arrendamiento financiero.

Verticales específicas: hoteles, alimentos, manufactura, automotriz, química, parques industriales.

Modelo: financiamiento como vehículo principal de adopción. Ya no es estimador, es proveedor de capital + ingeniería + operación.

### Enlight (enlight.mx)

Calculadora solo para empresas con consumo >=60,000 kWh/mes.

Inputs: consumo mensual, estado de la República, tarifa CFE.

Outputs: ahorro 1er año, ahorro vida del proyecto, ROI (año).

Producto: PV + BESS para industriales.

### OPS Global MX (opsglobal.mx)

Calculadora "avanzada" con claim de margen +/-10% de error.

Inputs detallados: ciudad (lista de 10), consumo mensual kWh, tarifa MXN/kWh, tipo de propiedad, tipo de techo, área disponible.

Outputs detallados: kWp recomendado, número de paneles, producción anual, inversión estimada, ahorro mensual/anual/25 años, amortización.

Lead-gen al final (nombre, tel, email).

## 2. Referentes internacionales

### EnergySage (USA, energysage.com)

Marketplace tipo-Kayak para paneles solares. El estándar de comparison shopping en USA.

- +10M usuarios, +500 instaladores pre-aprobados
- Comparación apples-to-apples de cotizaciones
- Asesores ("Energy Advisors") humanos por chat
- Gratis para usuario; cobra a instaladores $25-$300 por lead calificado
- ROI 800% reportado para instaladores

Distintivo: estandarización de cotizaciones (mismas asunciones cross-instaladores).

### Project Sunroof (Google, sunroof.withgoogle.com)

Solo USA. No cubre México. Activos desde 2015.

Tecnología: análisis 3D del techo desde imágenes satelitales de Google Earth. 60M edificios analizados, 79% técnicamente viables.

Inputs: solo la dirección.

Outputs: visualización 3D del techo, kWh anual, ahorro 20 años, instaladores cercanos.

Modelo: gratis, partnership con instaladores. Ahora también Solar API de pago para developers.

### PVWatts NREL (USA, pvwatts.nrel.gov)

Calculadora oficial gratuita del National Renewable Energy Laboratory.

Versión 8 actual: soporta bifacial, monthly irradiance losses, albedo, AC/DC ratio configurable, modelos térmicos detallados.

Inputs: lat/lon, capacidad, tipo de array (fijo/tracker), tipo de módulo, tilt, azimuth, losses, GCR.

Outputs: AC monthly + métricas anuales.

API JSON/XML. Es el stack base de muchos productos comerciales (incluye solarscan-mx via pvlib).

### Aurora Solar + HelioScope (aurorasolar.com)

Software profesional B2B para diseñadores e instaladores. No es calculadora para consumidor final.

- Aurora Solar: residencial, 3D visualization, energy yield NREL-aligned, propuestas para venta
- HelioScope: comercial/industrial, validado contra PVsyst con <1% diferencia
- Precio: enterprise SaaS

PVsyst (Suiza, no fetched) es el gold standard internacional para simulación PV.

## 3. Tabla comparativa de capacidades

| Capacidad | solarscan-mx hoy | Solar Change | Ecologic | Solfium | OPS | EnergySage | Sunroof | PVWatts |
|---|---|---|---|---|---|---|---|---|
| Calculadora gratuita | Sí | Sí | Sí | Sí | Sí | Sí | Sí | Sí |
| Sin registro para ver resultado | Sí | Sí | No | No | Parcial | Sí | Sí | Sí |
| Inputs por coordenadas | Sí | No | No | No | No | Sí | Sí | Sí |
| Inputs por XML CFDI | Sí | No | No | No | No | n/a | n/a | n/a |
| Captura manual de bimestres | Sí | No | No | Parcial | No | n/a | n/a | n/a |
| Tarifa CFE explícita 1A-1F+DAC | Sí | Sí | No | No | No | n/a | n/a | n/a |
| Filtra bimestres estimados/acumulados | Sí | No | No | No | No | n/a | n/a | n/a |
| Detección de techos automática | OSM | No | No | No | No | No | 3D satélite | No |
| Disclaimer de sesgo del motor | Sí | No | No | No | No | No | No | Sí |
| Trazabilidad de fuentes | Sí (CRE A/064) | No | No | No | No | No | No | Sí |
| Cálculo NPV/IRR | No | No | No | No | No | Sí (parcial) | Parcial | No |
| Número de paneles recomendados | No | No | Sí | Sí | Sí | Sí | Sí | No |
| Opciones de pago/financiamiento | No | No | Sí | Sí | No | Sí | Sí | No |
| Conexión con instaladores | No | Sí (form) | Sí (WhatsApp) | Sí (propio) | Sí (form) | Sí (red) | Sí (red) | No |
| Monitoreo post-instalación | No | No | No | Sí | No | No | No | No |
| Marketplace apples-to-apples | No | No | No | No | No | Sí | No | No |
| API pública | Sí (privada) | No | No | No | No | No | Sí (pago) | Sí |
| Open source | Sí | No | No | No | No | No | No | No |
| Soporte BESS / almacenamiento | No | No | No | Sí | Sí | No | No | No |
| PPA / leasing comercial | No | No | No | Sí | No | No | No | No |
| Análisis 3D del techo | No | No | No | No | No | No | Sí | No |
| Multi-idioma | No | No | No | Sí (EN/ES) | No | Sí | Sí | Sí |
| App móvil nativa | No | No | No | Sí | No | No | No | No |

## 4. Observaciones clave

A. Los mexicanos están polarizados en dos modelos: calculadora pública gratuita con lead-gen al final, o B2B con financiamiento integrado. Solfium es el único que cruza los dos.

B. Inputs típicos de los mexicanos: gasto MXN bimestral O consumo kWh + tarifa CFE. Solo Solar Change y nosotros ofrecemos las 8 tarifas domésticas explícitas. Los demás asumen tarifa promedio MXN/kWh.

C. Nadie en MX usa XML CFDI como input. Es una ventaja técnica diferenciadora real.

D. Outputs típicos: ahorro, tamaño del sistema, inversión, ROI. Algunos agregan 25 años, número de paneles, opciones de pago.

E. Modelo de negocio dominante: lead-gen. Ningún competidor mexicano cobra al usuario por la calculadora; todos cobran al instalador o son el instalador. Solfium opera el ciclo entero.

F. Tecnología visible: ninguno de los mexicanos publica qué motor PV usan. Mencionan "datos reales" o "radiación solar" sin trazabilidad. Project Sunroof y PVWatts (USA) sí son transparentes.

G. Project Sunroof rompió el paradigma con análisis 3D del techo desde satélite, pero solo cubre USA. En México nadie ofrece esto.

H. Aurora/HelioScope/PVsyst son herramientas profesionales para diseñadores, no consumidores. Caros, técnicos. Ningún competidor mexicano de consumo final usa este nivel de simulación.

## 5. Capacidades que solarscan-mx YA tiene y nadie más en MX

- Estimación con stack open source verificable (pvlib NREL + PVGIS + Acuerdo CRE A/064/2018 con columna `fuente` por fila).
- Soporte de XML CFDI con filtrado inteligente de bimestres estimados o acumulados.
- Detección automática de techos vía OSM con cálculo de área aprovechable.
- Disclaimer honesto del sesgo del motor (+13 a +33%).
- Cumplimiento LFPDPPP verificado por test (zero disk-write).
- Endpoints API listos para exponer (FastAPI con OpenAPI auto-docs).
- 257 tests + Lighthouse desktop 98 mobile 95 + audit-full 94/100.

## 6. Capacidades que solarscan-mx NO tiene y otros sí

Críticas (afectan utilidad real para el usuario):
- Número de paneles recomendados
- Estimación de costo de instalación (rango)
- Tiempo de amortización (payback)
- Mapa interactivo para seleccionar la ubicación
- Conexión con instaladores (lead-gen al final)
- App móvil

Importantes pero diferibles:
- NPV/IRR con inputs financieros
- Marketplace apples-to-apples
- Soporte BESS
- PPA/leasing comercial
- Multi-idioma EN/ES

Avanzadas (post-MVP):
- Análisis 3D del techo con imágenes satelitales
- Monitoreo post-instalación
- Whitelabel para instaladores

## 7. Gap de mercado identificado

Nadie en MX ofrece simultáneamente:
1. Trazabilidad técnica completa (open source + fuentes oficiales documentadas).
2. Soporte de datos reales del usuario (XML CFDI con filtros).
3. API pública con docs (para que instaladores chicos integren).
4. Detección de techos automática (incluso si solo con OSM, no satélite).
5. Honestidad del sesgo (no inflar números para vender).

Combinación de estos cinco no existe en el mercado mexicano. Es el espacio donde solarscan-mx puede pararse.

## 8. Distintivo recomendado

"El estimador solar open source más honesto y trazable de México, con datos oficiales verificables y API pública para desarrolladores."

Tres ejes de comunicación:
- Honestidad: disclaimer de sesgo, fuentes citadas, código abierto.
- Datos reales: XML CFDI como diferenciador técnico.
- Plataforma para todos: API pública gratuita para instaladores chicos que no pueden pagar Aurora Solar.

Mercado meta:
- Consumidor doméstico que quiere estimación honesta antes de pedir cotización a instalador.
- Instalador pequeño que quiere integrar estimaciones en su sitio sin pagar Aurora Solar.
- Investigadores/consultores energéticos que necesitan API reproducible.
- ONGs / programas gubernamentales (CFE, SENER) que requieren herramienta auditable.
