# HANDOFF — PV calculation (pvlib)
**Área:** motor fotovoltaico | **Última actualización:** 2026-05-15

## Capacidades del módulo

- **`pv_calculation/pvgis_tmy.py`**: descarga TMY (Typical Meteorological Year)
  desde PVGIS via `pvlib.iotools.get_pvgis_tmy()`. Cache local por (lat, lon)
  redondeados, TTL 30 días
- **`pv_calculation/pvwatts_chain.py`**: simulador anual basado en
  `pvlib.modelchain.ModelChain` con modelo PVWatts (NREL). Devuelve
  `PVResult(annual_kwh, specific_yield_kwh_per_kw, capacity_factor)`
- **`pv_calculation/pvgis_server.py`**: cliente alterno que consulta PVGIS
  server-side (no usado por API hoy — **0% cov**, candidato a P2.1)

## Decisiones clave

- 2026-04-27 (**BLOCKER activo P0.3**): motor local presenta **sesgo
  +13–33%** frente a PVGIS server-side. Decisión `pvlib local vs PVGIS
  server-side vs híbrido` pendiente de experto humano externo
- Mientras tanto, API usa `pvwatts_chain.py` local + disclaimer UI
  (`EstimateDisclaimer.tsx`) que comunica el sesgo
- TMY de PVGIS sobre PVGIS server-side: TMY es estático y reproducible;
  el server-side da estimaciones agregadas y nos llevó al sesgo
- SystemSpec usa default tilt=20°, azimut=180° (sur). Para validar
  predicciones C1/C2/C3 reales (P2.3) hay que medir el sistema instalado

## Capacidades NO disponibles

- **Validación contra ground truth real**: bloqueada por P0.3 (sin motor
  decidido, comparar contra C1/C2/C3 da resultados inválidos)
- **Modelos de pérdida por sombra / soiling**: PVWatts asume losses=0.14
  agregadas. No hay módulo de shading 3D
- **Multi-string / inverter clipping**: simulación es 1 string ideal
- **Predicción climática futura**: TMY es histórico, no proyectado

## Tests y cómo correrlos

```bash
pytest tests/unit/test_pvwatts_chain.py -v
pytest tests/integration/ -k "estimate"   # integración endpoint
```

- 13 tests pvwatts_chain (latitud, capacidad, tilt) — cubren rangos
  esperados y casos de error
- Tests de `/estimate` mockean `get_tmy()` y `simulate_annual()` para
  no pegar PVGIS real

## Próximos pasos del área

- **P0.3 BLOCKER humano**: experto designado por Marx revisa motor.
  Mientras, código no cambia
- **P2.3** (bloqueado por P0.3): comparar predicciones vs facturas C1/C2/C3
  reales. Reporte `% error` por cuenta y por mes
- **P2.1**: decidir destino de `pvgis_server.py` — si se mantiene como
  backup motor, tests E2E con mock; si no, borrar
- Documento de diagnóstico para experto: `.context/REVISION-MODELOS-PV.md`
