# CASO-EVALUACION-EXPERTO — Sprint E5

**Fecha:** 2026-05-16 | **Branch:** feature/landing-eval-experto-2026-05-16

## Objetivo
Un experto en física fotovoltaica audita el modelo `solarscan-mx`
usando la página `/evaluacion`. El objetivo NO es validar que el
número sea correcto, sino entender por qué el modelo tiene un sesgo
sistemático de +13% (CDMX/Mérida) a +33% (Tijuana) vs PVGIS server-side.

---

## Caso pre-seleccionado para evaluación

| Parámetro | Valor |
|---|---|
| Sitio | Nicolás Romero, EdoMéx |
| Lat / Lon | 19.62 / -99.32 |
| Capacidad | 5.0 kWp |
| Tilt | 20° |
| Azimuth | 180° (sur) |
| Defaults | NREL PVWatts v5 |

## Cómo invocar

### Vía página web
```
http://localhost:3000/evaluacion
```
(o el dominio en producción cuando se despliegue).

### Vía API directa
```bash
curl -X POST http://localhost:8000/v1/expert-estimate \
  -H "Content-Type: application/json" \
  -d '{
    "lat": 19.62,
    "lon": -99.32,
    "capacity_kw": 5.0,
    "tilt_deg": 20.0,
    "azimuth_deg": 180.0,
    "include_hourly": true
  }'
```

---

## Investigación previa documentada

Antes de armar el endpoint, intentamos resolver el sesgo por
hipótesis simples:

- `.context/TIJUANA-GAP-INVESTIGATION.md`:
  Probamos 5 modelos de transposición difusa (isotropic, haydavies,
  reindl, king, perez). **Resultado: ninguno resuelve Tijuana.** El bias
  residual es +30-34% incluso con isotropic (el menor). Perez NO ayuda.
- `.context/TEMP-MODEL-INVESTIGATION.json`:
  Probamos 4 modelos SAPM de temperatura del módulo. El mejor
  (insulated_back) reduce ~3% pero Tijuana sigue +29.5%.

**Conclusión propia:** el bias es multifactorial. Necesitamos diagnóstico
de un experto.

---

## Lo que el experto puede hacer en `/evaluacion`

### 1. Ver la cascada de pérdidas
6 steps en orden físico (GHI → POA → DC_STC → T_cell → PVWatts_losses
→ AC_final) con delta % y modelo aplicado citado por step.

### 2. Editar 18+ supuestos en vivo
- Pérdidas breakdown (soiling, shading, mismatch, wiring, connections,
  LID, nameplate, availability).
- Selectores de modelo (transposition, IAM, spectral, cell_temp, shading).
- Arquitectura (DC/AC ratio, η_inverter, albedo, γ_pdc, degradation).
- Sigmas de uncertainty (resource, transposition, soiling, degradation).

El waterfall + comparativa + bandas P50/P90 se actualizan con
debounce 500 ms al cambiar cualquier campo.

### 3. Descargar datos crudos
- **JSON full** con todos los inputs, outputs, cascada, citas y hash
  sha256 reproducible.
- **CSV hourly** con 8760 filas (ghi_w_m2, poa_w_m2, ac_kw) si se
  envió `include_hourly: true` en el request (toggle no expuesto en
  UI aún por payload size; se puede activar via API directa).

### 4. Comparar contra PVGIS server-side
El endpoint llama también a `simulate_annual_pvgis_server` y devuelve
la comparativa. El experto ve el bias en %.

### 5. Citas de fuentes
NREL TR-6A20-62641, IEC 61724-1:2021, IEA PVPS T13-18,
Perez 1990, Jordan-Kurtz 2012, Holmgren 2018 (pvlib).

---

## Preguntas específicas para el experto

1. **Origen del bias.** Dado que ni el modelo de transposición ni el
   modelo térmico explican el bias, ¿qué variables propones investigar?
   Sospechas razonables:
   - Aplicación duplicada o inconsistente de pérdidas
     (`losses_parameters` vs `losses_frac`).
   - Coeficientes IAM con `aoi_model="physical"` vs SAM-table.
   - Diferencias entre PVGIS-TMY y el motor server-side de PVGIS aún
     usando el mismo TMY.

2. **PR weather-corrected.** ¿La fórmula `PR_wc = Y_f / (Y_r × CK)` con
   `CK = 1 + γ_pdc × (T_cell - 25)` está correctamente implementada para
   un perito según IEC 61724-1:2021? ¿Debemos usar `T_cell_weighted`
   ponderado por POA en vez del promedio simple?

3. **Uncertainty RSS.** Los defaults (4/3/2/1) de IEA PVPS T13-18 son
   conservadores. ¿Para el contexto residencial MX con TMY PVGIS
   conoces mejores σ por categoría?

4. **Anomalía Tijuana.** El gap +30% es ~3× mayor que en CDMX/Mérida.
   ¿Hay algo conocido sobre PVGIS-TMY en zonas costeras fronterizas
   (June Gloom, anomalías marítimas)?

5. **Inputs faltantes.** ¿Falta algo crítico que un experto querría
   editar? Lista actual: 18 sliders/selects. Vista al final del archivo.

6. **PR realista.** Para Nicolás Romero (techo cálido, ~30°C T_amb
   promedio anual), ¿qué rango de PR_wc esperarías? Nuestro output
   debe caer dentro.

---

## Formato de feedback esperado del experto

Cualquier formato funciona, pero proponemos:

```markdown
# Feedback experto PV — 2026-05-XX

## Verdict
[Aceptable | Necesita correcciones menores | Necesita rework mayor]

## Origen probable del bias
...

## Correcciones puntuales recomendadas
- [campo X] → cambiar a [valor Y] porque [razón con cita]
- ...

## Inputs/outputs adicionales sugeridos
- ...

## Otros comentarios
- ...
```

Enviar a Marx (mdsamca2025@gmail.com) o como issue en
github.com/MarxCha/solarscan-mx.

---

## Sistema usado para reproducibilidad

El response del endpoint incluye `case_signature_sha256`, hash determinista
de todos los inputs+assumptions. Si el experto invoca el mismo caso
después de cambios en el código, comparar sha256 confirma reproducibilidad.

---

## Lista completa de inputs editables (al 2026-05-16)

### Caso
- lat, lon

### Sistema
- capacity_kw, tilt_deg, azimuth_deg

### Pérdidas (breakdown, %)
- soiling, shading_uniform, mismatch, wiring_dc, connections,
  lid, nameplate, availability

### Avanzado
- dc_ac_ratio, inverter_efficiency_percent, albedo,
  degradation_percent_per_year, gamma_pdc
- transposition_model (isotropic|haydavies|reindl|king|perez)
- iam_model (ashrae|physical|sapm|martin_ruiz)
- spectral_model (none|first_solar_2015)
- cell_temp_model (sapm_close|sapm_open|sapm_insulated|faiman|pvsyst)
- shading_mode (flat|pvgis_horizon)

### Uncertainty (sigmas %)
- sigma_resource, sigma_transposition, sigma_soiling, sigma_degradation

Total: **22 controles** vs 4 del endpoint `/estimate` regular.
