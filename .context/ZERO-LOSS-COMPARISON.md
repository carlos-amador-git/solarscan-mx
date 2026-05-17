# ZERO-LOSS-COMPARISON — Sprint F3

**Fecha:** 2026-05-16 | **Hipótesis (Gemini cross-audit):**
el bias positivo vs PVGIS-server podría venir de doble contabilidad
de pérdidas — PVGIS-TMY puede ya incluir mermas atmosféricas, y al
aplicarle nuestros `losses_parameters` (~15%) duplicamos.

## Configuración del experimento

- Sistema canónico: 5 kWp, tilt 20°, azimut 180°.
- 3 escenarios × 3 ciudades.
- Escenarios:
  · `zero_loss` (0% pérdidas) → si el gap PERSISTE en zero-loss,
    el bug está en irradiancia/T_cell, NO en doble contabilidad.
  · `with_losses_15pct` (baseline F1+).
  · `with_losses_14pct` (referencia histórica pre-F1).

## Resultados

### CDMX

| Escenario | Local pvlib | PVGIS server | Δ kWh | Bias % |
|---|---:|---:|---:|---:|
| with_losses_15pct | 7862.3 | 6918.3 | +944.0 | +13.65% |
| zero_loss | 9157.1 | 8139.1 | +1018.0 | +12.51% |
| with_losses_14pct | 7943.6 | 6999.7 | +943.9 | +13.49% |

### Mérida

| Escenario | Local pvlib | PVGIS server | Δ kWh | Bias % |
|---|---:|---:|---:|---:|
| with_losses_15pct | 6895.3 | 6013.4 | +881.9 | +14.67% |
| zero_loss | 8035.0 | 7074.5 | +960.4 | +13.58% |
| with_losses_14pct | 6966.8 | 6084.1 | +882.7 | +14.51% |

### Tijuana

| Escenario | Local pvlib | PVGIS server | Δ kWh | Bias % |
|---|---:|---:|---:|---:|
| with_losses_15pct | 8346.5 | 6218.6 | +2127.9 | +34.22% |
| zero_loss | 9719.9 | 7316.0 | +2403.9 | +32.86% |
| with_losses_14pct | 8432.8 | 6291.8 | +2141.0 | +34.03% |

## Conclusión automática

- **CDMX**: bias zero-loss = +12.51%, bias con pérdidas 15% = +13.65%, diferencia atribuible a pérdidas = +1.14%.
- **Mérida**: bias zero-loss = +13.58%, bias con pérdidas 15% = +14.67%, diferencia atribuible a pérdidas = +1.09%.
- **Tijuana**: bias zero-loss = +32.86%, bias con pérdidas 15% = +34.22%, diferencia atribuible a pérdidas = +1.36%.

## Interpretación

Si el bias en `zero_loss` es **bajo (<5%)**, el bug está en la cadena de pérdidas → corregir aplicación de losses_parameters.

Si el bias en `zero_loss` es **alto (>10%)**, el problema está en irradiancia/T_cell aguas arriba → revisar IAM, transposition, temperature model, gamma_pdc.

Si el bias **crece** notablemente al aplicar pérdidas (delta > 5%), hay doble contabilidad — PVGIS-TMY ya tiene asumidas algunas mermas.

## Veredicto

**Gemini blind spot A REFUTADO.**

El bias en zero-loss es de **+12.5%, +13.6% y +32.9%** (CDMX/Mérida/Tijuana) —
casi idéntico al bias con 15% de pérdidas. La diferencia atribuible a pérdidas
es +1.1–1.4% en las tres ciudades, lo cual es **coherente con un loss-chain
correcto, NO con doble contabilidad** (doble contabilidad daría una diferencia
de orden 10–15%).

Conclusión:
1. La hipótesis "PVGIS-TMY ya incluye pérdidas atmosféricas asimiladas y nosotros
   las aplicamos otra vez en `losses_parameters`" queda **descartada empíricamente**.
2. El bias residual vs PVGIS-server está aguas arriba — en la transposición de
   plano horizontal a plano de array, el AOI/IAM, o el modelo de temperatura
   de celda. Sprint E0 ya refutó transposition (Hay-Davies es el menos malo
   de los 5 modelos probados).
3. El gap Tijuana de +33% es **estructural, multifactorial, y NO resoluble desde
   los hooks que tenemos**. Cierra el sprint F3 sin acción correctiva — esto va al
   experto PV (blocker P0.3).

Para el experto:
- `tools/zero_loss_comparison.py` reproduce el experimento.
- `.context/TIJUANA-GAP-INVESTIGATION.md` documenta los 9 modelos ya probados.
- Los datos sugieren mirar: descomposición DNI/DHI (Erbs vs DISC vs DIRINT),
  modelo de claridad atmosférica del TMY local pvlib vs PVGIS server, y el
  spectral correction (que ahora está hard-coded `no_loss`).
