# Comparación sunscan-app vs pvlib (NREL) — 2026-04-27

**Sistema simulado:** 4.8 kWp (12 paneles × 400 W), tilt = 0.7 × |latitud|, azimut hacia el ecuador.

## Resultados

| Ubicación | Lat | sunscan kWh | pvlib kWh | Δ % | "horas" sunscan |
|---|---:|---:|---:|---:|---:|
| Nicolás Romero, MX | 19.62° | 8,860 | 9,237 | **−4.1%** | 2,215 |
| Mérida, MX (cálido) | 20.97° | 8,838 | 8,056 | **+9.7%** | 2,210 |
| Bogotá, CO (nublado) | 4.71° | 8,867 | 7,517 | **+18.0%** | 2,217 |
| Madrid, ES (alta lat) | 40.42° | 8,922 | 8,798 | **+1.4%** | 2,231 |
| Londres, UK (extremo) | 51.51° | 8,968 | 5,455 | **+64.4%** | 2,242 |

## El smoking gun

**Sunscan da el MISMO NÚMERO (≈8,800–8,970 kWh) en TODAS las ubicaciones**, desde Bogotá nublado hasta Londres a 51° de latitud. El modelo es esencialmente **una constante con ruido astronómico mínimo**.

**Variables que sunscan IGNORA totalmente:**
- Irradiancia real (GHI / DNI / DHI medida)
- Cobertura de nubes
- Temperatura ambiente (afecta eficiencia del panel)
- Estación del año (noon−sunrise apenas varía con la fecha)
- Diferencia entre día claro y día cubierto

**Variables que pvlib sí captura:**
- TMY (Typical Meteorological Year) de PVGIS — irradiancia real horaria
- Pérdidas térmicas y por ángulo de incidencia
- Eficiencia inversor + curva de potencia

## Por qué Nicolás Romero "calza" (la trampa)

El bug `noon - sunrise` en `sunlight_hours` da ~6 h/día en mid-latitudes mexicanas — número que **coincide con las "peak sun hours" reales** (irradiancia anual / 1000 W/m²) en zonas claras de México. Dos errores se compensan:

1. **Fórmula incorrecta**: `kWh = potencia × horas × factor` requiere "peak sun hours", no "horas de luz total".
2. **"Horas" incorrectas**: `noon - sunrise` da medio día — coincidentemente cercano a peak sun hours en clima soleado.

Cuando salimos del trópico claro:
- **Londres**: sunscan dice 8,968 kWh/año, realidad pvlib 5,455 → **+64% sobreestimación**.
- **Bogotá nublado**: +18% sobreestimación.

## Yield específico (kWh/kWp/año)

| Ubicación | sunscan | pvlib | Realidad esperada |
|---|---:|---:|---|
| Nicolás Romero | 1,846 | 1,925 | 1,800–2,000 ✓ |
| Bogotá | 1,847 | 1,566 | ~1,500 (alta nubosidad) |
| Madrid | 1,859 | 1,833 | 1,700–1,900 |
| **Londres** | **1,868** | **1,136** | ~1,000 (alta latitud) |

Sunscan reporta 1,868 kWh/kWp/año para Londres — **número de Querétaro, no de Londres**.

## Veredicto

**Sunscan-app NO es un estimador físico. Es una constante con maquillaje astronómico.** Funciona "OK" solo en el rango específico para el que casualmente compensan sus errores: latitudes 15–25° con cielo claro. Fuera de ese cinturón estrecho, **subestima o sobreestima 10–65%**.

**Recomendación:**

> **Reemplazar `solar_energy.py` por un wrapper de pvlib ModelChain.** Esfuerzo estimado: 4-6 h código + tests.

El stack queda:
- **Detección de tejados** → SAM/OSM (separable, ya funciona el flujo básico)
- **Cálculo fotovoltaico** → pvlib + PVGIS TMY (reemplaza `solar_energy.py` actual)
- **Salida** → mismo formato GeoDataFrame, mismas columnas, números físicamente defendibles

Después de migrar a pvlib, la **calibración deja de ser un problema** porque pvlib ya está validado por NREL contra datos de plantas reales.

## Scripts generados

- `/Users/Marx/Projects/sunscan-app/compare_sunscan_vs_pvlib.py` — comparación 1 ubicación
- `/Users/Marx/Projects/sunscan-app/compare_multi.py` — comparación 5 ubicaciones (esta tabla)
