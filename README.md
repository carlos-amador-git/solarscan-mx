# solarscan-mx

Estimador de potencial solar para techos en México. Combina detección de edificios
(OpenStreetMap), simulación fotovoltaica validada (pvlib NREL + PVGIS TMY) y cálculo
económico con tarifas CFE.

## Genealogía

Sucesor de [`sunscan-app`](https://github.com/EL-BID/Sunscan) del BID, que falló auditoría
con 35/100 (ver `.context/AUDIT-FULL-2026-04-26.md` en el repo predecesor). En lugar de
remendar el código original, se construye desde cero usando **pvlib-python** (estándar NREL)
como base física defendible.

## Diferencias clave vs sunscan-app

| Componente | sunscan-app | solarscan-mx |
|---|---|---|
| Cálculo fotovoltaico | `astral` + fórmula buggy (50% subestimación, indiferente al clima) | `pvlib.modelchain.ModelChain` con TMY de PVGIS |
| Detección de tejados | SAM (91% ruido sin filtros) | OSM/OSMnx primario, SAM externalizado opcional |
| Geografía | Sin validación (acepta cualquier float) | Validación México continental + zona tarifaria CFE |
| Resultado | kWh/año genérico | kWh + kWp + paneles + payback MXN según tarifa CFE |
| Tests | Cero | pytest + cobertura objetivo 70% |

## Instalación

```bash
git clone https://github.com/MarxCha/solarscan-mx
cd solarscan-mx
python3.11 -m venv .venv
.venv/bin/pip install -e '.[all]'
```

## Estado

🚧 Pre-alpha. Plan completo en `.context/PLAN-current.md` (espejo del de sunscan-app).

## Licencia

Apache-2.0.
