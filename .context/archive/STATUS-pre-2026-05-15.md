# STATUS archivado — pre 2026-05-15

Snapshot del STATUS.md antes del cierre de `/sprint-implement` modo
autónomo del 2026-05-15. Las secciones Sprint 1, Sprint 2 y fases F0-F8
se mueven aquí para mantener STATUS.md vivo bajo el cap de 100 líneas
(Protocol v5).

## Done — Sprint 2 (2026-05-08, post `/sprint-implement`)

- **P0.4 Endpoint `/detect`** — cerrado:
  - `detection/cache.py` (bbox normalizado a 4 decimales, TTL 7 días, JSON)
  - `detection/detect.py` con `detect_buildings()` + cómputo área en EPSG:6372
  - Endpoint `POST /detect` con manejo Empty-BBox (HTTP 422) y OutsideMexicoError
  - 20 tests (cache jitter, hit/miss, empty, validaciones HTTP) — cobertura 97%
  - Threshold "techo aprovechable" = ≥50 m² explícito
- **P0.7 Política retención XMLs LFPDPPP** — cerrado:
  - Test `test_ingest_xml_writes_nothing_to_disk` parchea `open()` y `Path.write_*`
    con detector de modos de escritura → demuestra zero persistencia propia
  - Aviso de Privacidad ampliado con política técnica explícita
  - 9 tests verifican detector + endpoint + texto del aviso

## Done — Sprint 1 (2026-05-08)

- **P0.1 Pivote ingesta XML local** — cerrado:
  - `ingestion/cfdi_parser.py` (parser agnóstico CFDI 3.3 + 4.0, 98% cov)
  - Endpoint `POST /ingest/cfe-xml` multi-file 1-6 XMLs
  - `claude_client.py`, `prompts.py`, `extractors.py` borrados
  - Dep `anthropic` quitada de `pyproject.toml`
  - Frontend `ReceiptUploader.tsx` reescrito multi-XML, build verde 162 kB First Load
  - Aviso de Privacidad reescrito (sin Anthropic, procesamiento 100% local)
- **P0.5 Cadena ingesta → /estimate** — cerrado:
  - 2 tests integración (C1 bajo consumo, C2 alto consumo)
  - Mock de `get_tmy` y `simulate_annual` para no pegar PVGIS real
  - Verifica que `tariff_category` y `estimated_annual_kwh` derivados del XML
    alimentan correctamente al endpoint `/estimate`

## Done — fases anteriores (2026-04-27, post-MVP F0–F8)

F1 skeleton, F2 detection (bbox/geo_validation/osm_buildings), F3 PV
(pvgis_tmy/pvwatts_chain), F4 calibration, F5 economics (TariffSchedule +
climate_zones + tariff_loader + billing), F6 API (/health + /estimate),
F7 UI Next.js + Tailwind v4 + shadcn, F8 Docker + CI matrix 3.11/3.12.

Datos CFE oficiales 2026-04 cargados en `data/cfe_tariffs_2026_abril.json`.
