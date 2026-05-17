"""Sprint G2 — módulo de geografía mexicana.

Datos INEGI 2024 (32 estados, 2062 municipios + 32 "estado completo")
construidos en `scripts/build_inegi_municipios_2024.py`.

Centroides:
  - Estado: capital estatal (datos públicos hardcoded).
  - Top-42 municipios populosos: centroide específico.
  - Resto: fallback al centroide del estado.
"""
