# TIJUANA-GAP-INVESTIGATION — Sprint E0

**Fecha:** 2026-05-16 | **Hipótesis (Gemini cross-audit):**
el bias +33% Tijuana viene del modelo de transposición difusa.

## Configuración del experimento

- Sistema canónico: 5.0 kWp, tilt 20.0°, 
  azimut 180.0°, losses 14%.
- Referencia: PVGIS server-side (PVcalc API) misma config.
- Modelos comparados: isotropic, haydavies, reindl, king, perez.
- Ciudades: CDMX, Mérida, Tijuana.

## Resultados

### CDMX — PVGIS-server ref: 6999.7 kWh/año

| Modelo | kWh anual | Bias kWh | Bias % |
|---|---:|---:|---:|
| isotropic | 7798.9 | +799.3 | +11.42% |
| haydavies | 7862.3 | +862.6 | +12.32% |
| reindl | 7866.6 | +866.9 | +12.39% |
| king | 7886.9 | +887.2 | +12.67% |
| perez | 7933.2 | +933.5 | +13.34% |

### Mérida — PVGIS-server ref: 6084.1 kWh/año

| Modelo | kWh anual | Bias kWh | Bias % |
|---|---:|---:|---:|
| isotropic | 6839.2 | +755.1 | +12.41% |
| haydavies | 6895.3 | +811.2 | +13.33% |
| reindl | 6899.5 | +815.4 | +13.40% |
| king | 6919.0 | +834.9 | +13.72% |
| perez | 6987.7 | +903.6 | +14.85% |

### Tijuana — PVGIS-server ref: 6291.8 kWh/año

| Modelo | kWh anual | Bias kWh | Bias % |
|---|---:|---:|---:|
| isotropic | 8231.7 | +1940.0 | +30.83% |
| haydavies | 8346.5 | +2054.7 | +32.66% |
| reindl | 8349.7 | +2057.9 | +32.71% |
| king | 8333.0 | +2041.2 | +32.44% |
| perez | 8418.8 | +2127.1 | +33.81% |

## Conclusión automática

- **CDMX**: modelo con menor |bias|: **isotropic** (+11.42%).
- **Mérida**: modelo con menor |bias|: **isotropic** (+12.41%).
- **Tijuana**: modelo con menor |bias|: **isotropic** (+30.83%).

## Decisión y hallazgo crítico

**🔴 La hipótesis Gemini está REFUTADA.** Perez NO reduce el bias — en
las 3 ciudades es el peor de los 5 modelos. La diferencia entre el
mejor (isotropic) y el peor (perez) es de solo ~2-3 puntos porcentuales,
y el bias residual con CUALQUIER modelo es:

- CDMX: +11–13%
- Mérida: +12–15%
- **Tijuana: +30–34%** (orden de magnitud diferente)

Esto demuestra que **el bias NO se origina en la transposición difusa**.
La causa raíz está en otro lado.

## Hipótesis revisadas (para Sprint E1 y feedback al experto)

1. **Temperatura del módulo** — `pvwatts_chain.py` usa
   `temperature_model_parameters=SAPM["close_mount_glass_glass"]`
   (peor disipación = +T_cell = -P_dc). PVGIS server-side podría usar
   `open_rack_glass_glass` o un modelo distinto. Diferencia esperada
   típica: 3-7% en condiciones cálidas.

2. **Diferencia de aplicación de pérdidas** — `pvwatts_chain` define
   en `losses_parameters` un total de **15%** (soiling 2 + shading 3 +
   snow 0 + mismatch 2 + wiring 2 + connections 0.5 + lid 1.5 +
   nameplate 1 + age 0 + availability 3) y a la vez setea
   `losses_frac=0.14` en SystemSpec. Estos pueden estar aplicándose
   de forma duplicada o no consistente con los 14% que recibe PVGIS-server
   via `loss=14`. Esto explicaría ~1-2% adicional.

3. **AOI model "physical"** — usa el coeficiente de reflexión de Fresnel
   con vidrio AR. PVGIS server-side puede usar tablas tabuladas SAM o
   no aplicar IAM. Diferencia esperada: 2-4%.

4. **gamma_pdc -0.004** — coeficiente de pérdida térmica del módulo.
   PVGIS-server usa típicamente -0.0045 (Suri et al.). Diferencia ~1-2%
   en climas cálidos.

5. **Tijuana anomalía adicional (+30%)** — la magnitud sugiere algo más
   sistémico:
   - PVGIS-TMY de Tijuana podría tener anomalías (zona costera fronteriza).
   - Pérdidas por nubes marinas (June Gloom) no capturadas en TMY medio.
   - `pvwatts_chain` con TMY de PVGIS pero motor pvlib puede tener
     desajustes con el motor de PVGIS-server que usa el mismo TMY.

## Decisión técnica para Sprint E1

1. **NO cambiar el default** del transposition model en `/estimate`.
   `haydavies` (default actual pvlib) ya es razonable.

2. **Exponer transposition_model como input** del endpoint
   `/v1/expert-estimate` para que el experto pueda probar.

3. **Instrumentar la cascada de pérdidas** (E1) capturando explícitamente
   T_cell, AOI loss, soiling, etc. Esto le permitirá al experto
   identificar la fuente real del bias mirando los hourly data.

4. **Probar `open_rack_glass_glass` vs `close_mount_glass_glass`** en
   un script complementario antes de exponerlo como input.

5. **Documentar honestamente** en la methodology section que el bias
   +30-34% Tijuana NO está resuelto y es exactamente lo que pedimos al
   experto que ayude a diagnosticar.

## Datos para el experto

JSON crudo con los 15 valores (5 modelos × 3 ciudades) está en
`TIJUANA-GAP-INVESTIGATION.json` para que el experto pueda
correr sus propios análisis estadísticos.

## Followup #1: Temperature Model Investigation

Probamos 4 modelos SAPM para `temperature_model_parameters` (script
`tools/temp_model_investigation.py`, salida en
`TEMP-MODEL-INVESTIGATION.json`):

| Ciudad | open_rack_glass_glass | close_mount_glass_glass | open_rack_glass_polymer | insulated_back_glass_polymer |
|---|---:|---:|---:|---:|
| CDMX | +18.49% | +12.32% | +19.63% | **+9.43%** |
| Mérida | +18.94% | +13.33% | +20.05% | **+10.72%** |
| Tijuana | +39.56% | +32.66% | +41.03% | **+29.47%** |

Conclusión: el modelo de temperatura más conservador
(`insulated_back_glass_polymer`, peor disipación) reduce el bias en
~3% pero **NO resuelve Tijuana** (+29.47% residual).

## Conclusión global Sprint E0

El bias +30% Tijuana es **multifactorial** y no se explica por
una sola variable. Las pruebas refutaron las hipótesis simples
(transposición, modelo térmico). Causas plausibles restantes:

1. Diferencias entre `pvlib.modelchain` y el motor server-side de
   PVGIS en la cadena completa (no solo transposición o T_cell).
2. PVGIS-TMY de Tijuana puede tener anomalías regionales (frontera,
   marítimo, June Gloom no capturado).
3. Aplicación duplicada o no consistente de `losses_parameters`
   vs `losses_frac` en pvwatts_chain.

Esta información rica es exactamente lo que el experto PV
necesita para diagnosticar. Sprint E1 instrumenta cada paso de
la cascada para que el experto pueda inspeccionar variable por
variable en `/evaluacion`.
