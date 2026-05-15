# DECISIONS — solarscan-mx

Registro cronológico de decisiones técnicas/arquitectónicas significativas.
Solo entran aquí decisiones que impactan más de un módulo o que cierran un debate.

---

## 2026-05-08 · Pivote ingesta a XML CFDI local (sin LLM)

**Decisión:** eliminar dependencia de Anthropic API en el extractor de recibos.
Cambiar a parseo local del XML CFDI con `xml.etree` (stdlib).

**Razón:**
1. Regla del CEO "ninguna API de pago como dependencia operativa".
2. Validación con XMLs reales (3 cuentas Nicolás Romero) demostró que el XML
   expone TODOS los campos que necesitamos (Dias, ESTIMACION, TarifaSICOM,
   Total con centavos, ConsumoDiario, RPU, dirección) más limpios que el PDF.
3. Costo $0, latencia <10 ms vs ~3 s del LLM, 100 % reproducible en tests.

**Consecuencias:**
- Frontend `ReceiptUploader.tsx` se reescribe para multi-file XML.
- `claude_client.py`, `prompts.py`, dep `anthropic` se eliminan.
- Endpoint `/ingest/cfe-receipt` reemplazado por `/ingest/cfe-xml`.
- El usuario ahora debe descargar XML desde app.cfe.mx Mi Espacio (1 click por
  bimestre) en vez de fotografiar el recibo. Trade-off UX aceptado.

**Referencias:** PLAN-current.md P0.1; XMLs validados en `/tmp/cfe-validate/`.

---

## 2026-05-08 · Filtros en `derive_annual_kwh` (no sumar bimestres no comparables)

**Decisión:** filtrar bimestres con `is_estimated=True` o `days_in_period`
fuera de [55, 65] al calcular kWh anual estimado. No sumar ciegos los 6.

**Razón:** validación con 3 cuentas reales mostró que TODAS tienen 1-2
bimestres acumulados (>120 días) y 1-2 estimados (no medidos). Sumar ciego
sobreestima 30-50 %. Caso C1: suma cruda 437.81 vs filtrado 256.56 (–41 %).

**Reglas:**
- ≥4 limpios → high
- 3 limpios → medium
- 1-2 limpios → low
- 0 limpios pero hay kwh → fallback promedio crudo, low
- 0 kwh → None, low

**Referencias:** `src/solarscan_mx/ingestion/schemas.py::derive_annual_kwh`.

---

## 2026-05-08 · Motor PV queda en BLOCKER humano (no se cierra esta sesión)

**Decisión:** P0.3 (sesgo +13–33 % pvlib local vs PVGIS server-side) NO se
intenta resolver con Claude. Activado protocolo "pause for human expert".

**Razón:** memoria global del usuario marca sesgo modelístico >10 % fuera de
expertise como pausa obligatoria. La calibración pvlib es física fotovoltaica
aplicada; un experto humano lo cierra mejor.

**Estado entretanto:** API sigue usando `pvwatts_chain.py` (local). Disclaimer
en respuestas pendiente. Documento de diagnóstico ya redactado en
`.context/REVISION-MODELOS-PV.md`.

**Quien desbloquea:** experto PV designado por Marx + entrega de diagnóstico.

---

## 2026-05-08 · Cache Overpass: bbox normalizado a 4 decimales (~11 m)

**Decisión:** la clave de cache de respuestas Overpass se construye redondeando
las 4 coordenadas del bbox a 4 decimales (≈11 m precisión a esta latitud).
TTL 7 días, almacenado como JSON en `~/.cache/solarscan-mx/overpass/`.

**Razón:** Gemini detectó (gap a) que cache por bbox flotante puro fragmenta
hits por jitter de coordenadas (`-99.000001` vs `-99.000002` darían claves
distintas). 4 decimales colapsa jitter sub-métrico y sigue siendo único para
bboxes legítimamente distintos. Considerado H3/S2 Cells y descartado por
over-engineering para MVP.

**Verificación:** test `test_jittered_bbox_hits_same_cache` con dos bboxes
que difieren <0.0001° prueba que ambos van al mismo archivo.

**Referencias:** `src/solarscan_mx/detection/cache.py`, Sprint 2A.

---

## 2026-05-08 · Política retención XMLs: zero disk writes verificable

**Decisión:** los XMLs CFDI procesados por `/ingest/cfe-xml` no tocan disco
en ningún momento. El test `test_ingest_xml_writes_nothing_to_disk` parchea
`builtins.open` y `Path.write_*` con detector de modos de escritura para
demostrarlo empíricamente.

**Razón:** Gemini (gap c) marcó la promesa "no se almacena" como subjetiva
sin tests. Ahora es verificable en CI.

**Trade-off aceptado:** se permite escritura en `/tmp` y `/var/folders/`
(uploads temporales del SDK FastAPI/Starlette gestionados fuera de nuestro
código). El criterio es: **nuestro código** no persiste nada propio.

**Referencias:** `tests/integration/test_privacy_retention.py`, Sprint 2B.

---

## 2026-05-08 · Mapeo municipios CFE: scope reducido a 5 estados piloto

**Decisión:** P1.1 ya no intenta mapear los 2,469 municipios MX. Cubrirá 5
estados piloto (CDMX, Edomex, Yucatán, Sonora, NL) más una heurística de
temperatura como fallback. Los 2,469 completos van a P3.5.

**Razón:**
1. El pivote XML (P0.1) entrega `tariff_category` directamente del XML
   (campo `TarifaSICOM`), por lo que el mapeo solo es fallback para usuarios
   sin XML.
2. Parsear el PDF DOF para 2,469 municipios en 1 día es irreal.
3. Los 5 estados piloto cubren ≥60 % de la población mexicana — suficiente
   para MVP defendible.

**Referencias:** BLOCKERS.md "Datos CFE oficiales"; PLAN-current.md P1.1.
