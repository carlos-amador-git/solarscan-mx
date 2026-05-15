# Revisión técnica pendiente — modelos PV

**Estado:** BLOQUEADO esperando experto en física fotovoltaica.
**Fecha:** 2026-04-27
**Decisor:** Marx (CEO MD Consultoría TI)
**Disposición:** ambos motores coexisten en el código; ninguno seleccionado por default.

---

## Lo que se construyó

Dos motores de cálculo PV viven side-by-side en `src/solarscan_mx/pv_calculation/`:

1. **`pvwatts_chain.py`** — pipeline local con pvlib.ModelChain (PVWatts NREL).
   Descarga TMY de PVGIS y simula localmente.

2. **`pvgis_server.py`** — wrapper sobre PVGIS PVcalc server-side.
   El servidor de JRC calcula la generación con su propio motor.

Ambos consumen `SystemSpec(capacity_kw, tilt_deg, azimuth_deg, losses_frac)`.

---

## Lo que se observó (5 kWp, tilt 20°, azimuth Sur, losses 14%)

| Ciudad | local pvlib | PVGIS server-side | sesgo | benchmark literatura¹ |
|---|---|---|---|---|
| Nicolás Romero (19.62°N) | 1589 kWh/kWp | 1408 | +13% | 1700–1900 |
| Mérida (20.97°N) | 1379 | 1217 | +13% | 1700–1900 |
| Tijuana (32.51°N) | 1669 | 1258 | **+33%** | 1700–1900 |

¹ Promedio nacional residencial MX cita ~1800 kWh/kWp ([Wikipedia: Solar power in Mexico](https://en.wikipedia.org/wiki/Solar_power_in_Mexico)).
  Norte (Sonora, Chihuahua) hasta 2200 kWh/kWp.

---

## Configuración actual del pipeline local (pvwatts_chain.py)

```python
PVSystem(
    surface_tilt=20.0,
    surface_azimuth=180.0,
    module_parameters={"pdc0": 5000.0, "gamma_pdc": -0.004},
    inverter_parameters={"pdc0": 5000.0, "eta_inv_nom": 0.96},
    temperature_model_parameters=
        TEMPERATURE_MODEL_PARAMETERS["sapm"]["close_mount_glass_glass"],
    losses_parameters={
        "soiling": 2, "shading": 3, "snow": 0, "mismatch": 2,
        "wiring": 2, "connections": 0.5, "lid": 1.5,
        "nameplate_rating": 1, "age": 0, "availability": 3,
    },
)
ModelChain(..., aoi_model="physical", spectral_model="no_loss",
           losses_model="pvwatts")
```

TMY: `pvlib.iotools.get_pvgis_tmy(map_variables=True)` (default DB SARAH3).

---

## Cambios que ya se aplicaron durante el debug (antes del bloqueo)

| Cambio | Antes | Después | Efecto medido |
|---|---|---|---|
| Activar pérdidas PVWatts | `losses_model` no seteado (default "no_loss") | `losses_model="pvwatts"` | −15% en kWh anuales |
| Modelo térmico realista para techo residencial | `open_rack_glass_glass` | `close_mount_glass_glass` | −5% adicional |

---

## Hipótesis a evaluar (preguntas para el experto)

### Sobre el sesgo +13% (Nicolás Romero, Mérida)
- ¿El modelo de transposición de irradiancia POA en pvlib (default Hay-Davies isotropic) difiere del que usa PVGIS server-side y por eso queda 13% alto?
- ¿Los `losses_parameters` que estoy usando suman algo distinto al `loss=14%` plano que pasa al server-side? (los míos suman ~14% multiplicativo, el del server es lineal)
- ¿`aoi_model="physical"` (Snell sin reflexión-AOI loss) infla vs el AOI que usa PVGIS?

### Sobre el sesgo +33% (Tijuana)
- ¿Por qué este caso es atípico? Tijuana tiene clima costero marino. ¿El TMY SARAH3 sobrestima DNI en costas marítimas y mi pipeline lo amplifica más que el server-side?
- ¿Aerosoles marinos / niebla matutina deberían incluirse vía un `spectral_model` distinto a `no_loss`?
- ¿La temperatura ambiente en TMY Tijuana es lo suficientemente fresca para que `close_mount` siga dando demasiado kWh?

### Sobre la decisión arquitectural
- Dada la magnitud de las decisiones modelísticas que cambian ±20% el resultado, ¿es defendible mantener un pipeline local pvlib o conviene usar PVGIS server-side como única fuente para producción?
- ¿Existe un benchmark de validación cruzada vs facturas CFE reales que se pueda usar como ground truth?
- ¿Solargis Evaluate (de pago) o NSRDB cambiarían materialmente los resultados?

---

## Lo que el experto puede ejecutar para reproducir

```bash
cd /Users/Marx/Projects/solarscan-mx
source .venv/bin/activate
python - <<'EOF'
from solarscan_mx.pv_calculation.pvgis_tmy import get_tmy
from solarscan_mx.pv_calculation.pvwatts_chain import SystemSpec, simulate_annual
from solarscan_mx.pv_calculation.pvgis_server import simulate_annual_pvgis_server

sp = SystemSpec(capacity_kw=5.0)
for name, lat, lon in [("Nicolás Romero", 19.62, -99.32),
                       ("Mérida", 20.97, -89.62),
                       ("Tijuana", 32.51, -117.04)]:
    local = simulate_annual(lat, lon, sp, get_tmy(lat, lon))
    server = simulate_annual_pvgis_server(lat, lon, sp)
    print(f"{name:18s} local={local.specific_yield_kwh_per_kw:.0f}  "
          f"server={server.specific_yield_kwh_per_kw:.0f}")
EOF
```

Cache PVGIS local en `~/.cache/solarscan-mx/pvgis/` (parquet por punto).

---

## Resolución esperada

El experto entrega:
1. Diagnóstico del sesgo +13%/+33% (qué parámetro modelístico está mal calibrado).
2. Recomendación de motor para producción (local pvlib vs server-side vs híbrido).
3. (Idealmente) un dataset de validación contra facturas CFE de 5–10 instalaciones reales.

Hasta entonces, el endpoint `/estimate` del API sigue usando `pvwatts_chain.py` (local) **con un disclaimer en el response** sobre la incertidumbre del modelo.
