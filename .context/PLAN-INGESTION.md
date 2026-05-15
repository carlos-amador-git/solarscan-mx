# PLAN — Ingesta de documentos por drag-and-drop (v2 post-Gemini)

**Fecha:** 2026-04-27
**Sprint:** 1 (recibo CFE del usuario, 2 días)

## Cambios v2 vs v1 (cross-audit Gemini)

| Hallazgo | Aplicación |
|---|---|
| **P0 LFPDPPP**: aviso de privacidad + opt-in obligatorio | Endpoint `/legal/aviso-privacidad` + checkbox bloqueante en UI |
| **P0 OOM con 10 MB**: límites realistas | max 5 MB, max 5 páginas PDF, stream upload, content-type whitelist estricta |
| **P1 Estacionalidad**: extrapolar 1 bimestre a año es error grave | Extraer **historial de hasta 6 bimestres** del recibo. Si <3 bimestres → `confidence="low"` |
| **P1 Costo/perf**: Sonnet caro para OCR | `claude-haiku-4-5` (10× más barato, suficiente para OCR estructurado) |
| **P2 Formatos múltiples** | Few-shot con ejemplo de formato 2024 y 2025 en el prompt |
| **P2 UI sin feedback** | Steps: "Subiendo → Detectando formato → Extrayendo historial → Listo" |
| Estimación realista | **2 días, no 1** |

## Decisión arquitectural: PDF directo a Claude (no rasterización)

Anthropic Messages API soporta `document` content type con PDF nativo
(claude-haiku-4-5, hasta 32 MB / 100 páginas) desde 2024. **NO requerimos
poppler/pdf2image**. Si falla en algún recibo CFE específico, fallback con
`pdf2image` documentado pero no en MVP.

## Sprint 1 — Backend

**Nuevo módulo:** `src/solarscan_mx/ingestion/`

```
ingestion/
├── __init__.py
├── schemas.py          # Pydantic: CFEReceiptExtraction, ConsumptionPeriod
├── prompts.py          # System prompts + few-shot examples
├── claude_client.py    # Wrapper anthropic.Anthropic con retries
├── extractors.py       # extract_cfe_receipt(file_bytes, content_type) -> CFEReceiptExtraction
└── privacy.py          # Aviso de privacidad text + helpers
```

**Endpoint en `api/main.py`:**
```python
@app.get("/legal/aviso-privacidad")
def aviso_privacidad() -> AvisoPrivacidad: ...

@app.post("/ingest/cfe-receipt", response_model=CFEReceiptExtraction)
async def ingest_cfe_receipt(
    file: UploadFile = File(...),
    consent: bool = Form(...),  # opt-in LFPDPPP
) -> CFEReceiptExtraction: ...
```

Restricciones:
- max file size 5 MB
- content-type whitelist: `application/pdf`, `image/jpeg`, `image/png`, `image/webp`
- consent=true requerido (422 si no)
- rate limit por IP: 10 req/h con `slowapi` (memoria local; redis cuando vaya a prod)
- timeout Claude API: 60 s

**Privacidad/datos (LFPDPPP cumplimiento):**
- Endpoint público `/legal/aviso-privacidad` con texto del aviso
- Checkbox opt-in en UI bloquea upload
- El archivo NO se persiste; se procesa en memoria y se descarta
- El JSON extraído tampoco se guarda backend; vuelve al cliente
- Anthropic NO entrena con API data por default (verificable en su DPA)

## Sprint 1 — Schema de extracción

```python
class ConsumptionPeriod(BaseModel):
    period_label: str        # "MAR 2026"
    year: int
    month_end: int           # 1-12
    kwh: float | None
    amount_mxn: float | None

class CFEReceiptExtraction(BaseModel):
    service_number: str | None
    address_raw: str | None
    municipality: str | None
    state: str | None
    tariff_category: Literal["1","1A","1B","1C","1D","1E","1F","DAC"] | None
    tariff_category_confidence: Literal["high","medium","low"]
    current_period_start: date | None
    current_period_end: date | None
    current_period_kwh: float | None
    current_period_amount_mxn: float | None
    consumption_history: list[ConsumptionPeriod]   # hasta 6, ordenado más reciente primero
    estimated_annual_kwh: float | None             # promedio bimestral × 6
    estimated_annual_kwh_confidence: Literal["high","medium","low"]
    missing_fields: list[str]
    notes: str | None
```

Lógica `confidence`:
- `tariff_category_confidence=high` si la palabra "Tarifa 1" aparece literal
- `estimated_annual_kwh_confidence=high` si ≥6 bimestres en historial; `medium` si 3-5; `low` si <3

## Sprint 1 — Tests

`tests/integration/test_ingestion.py`:
- Mock de `anthropic.Anthropic` con respuesta basada en JSON real de Nicolás Romero
- Casos:
  - PDF válido + consent=true → 200 con extracción completa
  - PDF válido + consent=false → 422
  - PDF > 5 MB → 413
  - content-type inválido → 415
  - Mock de Claude API timeout → 504
  - Mock de Claude API JSON inválido → 502
  - Rate limit excedido → 429

Coverage objetivo: ≥85% en `ingestion/`.

## Sprint 1 — Frontend

**Nuevo componente:** `web/src/components/ReceiptUploader.tsx`
- `react-dropzone` con validación de tipo y tamaño en cliente
- Checkbox opt-in con link a aviso de privacidad (modal o página dedicada)
- Estados: `idle | consent_required | uploading | extracting | review | success | error`
- En `review`: muestra los campos extraídos editables + warnings si confidence ≠ high
  + botón "Usar estos datos" que rellena el `EstimatorForm`
- En `extracting`: spinner con steps simulados ("Detectando formato CFE…")

**Integración con `EstimatorForm.tsx`:**
- Botón "📄 Usar mi recibo CFE" toggle un panel `ReceiptUploader`
- Al confirmar, hace `setTariffCategory(...)` + `setAnnualConsumption(estimated_annual_kwh)`
- Muestra badge con `confidence` ("Calculado de 6 bimestres" / "Estimado con 2 bimestres ⚠")

## Dependencias nuevas

Backend:
- `anthropic>=0.40` en `[api]` extras
- `python-multipart>=0.0.9`
- `slowapi>=0.1.9`

Frontend:
- `react-dropzone` en `web/`

## Riesgos remanentes (no resueltos en Sprint 1)

1. **CAPTCHA contra abuso de tokens**: agendado a Sprint 1.5 si vemos abuso real
2. **Recibos con formato CFEinternacional u otros países**: prompt rechaza explícitamente
3. **Recibos comerciales/industriales (PDBT, GDMTH)**: prompt rechaza, sólo doméstico

## Criterios de aceptación Sprint 1

- [ ] `/ingest/cfe-receipt` 200 con JSON estructurado para PDF válido + consent
- [ ] `/legal/aviso-privacidad` 200 con texto LFPDPPP-compliant
- [ ] Validación tipo, tamaño, consent, rate limit funcionan
- [ ] Mock-tests verdes en CI sin pegarle a Claude API
- [ ] UI: dropzone + opt-in + steps + review + autofill funcionan
- [ ] Disclaimer y aviso de privacidad accesibles desde UI
- [ ] ruff + tests verdes; cobertura ≥85% en ingestion/
- [ ] Validación E2E con recibo real de Nicolás Romero (ground truth)
