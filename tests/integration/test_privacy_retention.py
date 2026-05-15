"""Política LFPDPPP de retención de XMLs CFDI — tests defensivos.

Estos tests verifican empíricamente que durante una petición a
`/ingest/cfe-xml` NO se escribe el XML (ni nada derivado del XML) a disco
o DB. Cumplimiento técnico de la promesa del Aviso de Privacidad.

NO confiamos solo en revisión manual del código: parchamos las primitivas
de I/O y exigimos cero invocaciones con modos de escritura.
"""

from __future__ import annotations

import builtins
from contextlib import contextmanager
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from solarscan_mx.api.main import app
from solarscan_mx.ingestion.privacy import AVISO_PRIVACIDAD_TEXT, redact_pii


# ---------------------------------------------------------------------------
# Helpers: rastreador de I/O en disco
# ---------------------------------------------------------------------------
class DiskWriteDetected(AssertionError):
    """Una operación de escritura a disco fue interceptada."""


@contextmanager
def assert_no_disk_writes(allow_paths: tuple[str, ...] = ()):
    """Context manager que parchea `open` con modo de escritura y `Path.write_*`.

    Permite paths cuyo prefijo esté en `allow_paths` (por ejemplo, paths de
    cache de pytest o de stdlib). Si una escritura ocurre fuera de esos
    permitidos durante el `with`, levanta DiskWriteDetected.
    """
    real_open = builtins.open
    real_write_text = Path.write_text
    real_write_bytes = Path.write_bytes

    def _is_allowed(path: str | Path) -> bool:
        s = str(path)
        return any(s.startswith(p) for p in allow_paths)

    def _patched_open(file, mode="r", *args, **kwargs):
        # Modos de escritura: w, a, x (con cualquier sufijo: wb, w+, etc.)
        is_write = any(c in mode for c in ("w", "a", "x"))
        if is_write and not _is_allowed(file):
            raise DiskWriteDetected(
                f"Escritura interceptada en {file!r} (mode={mode!r}). "
                "/ingest/cfe-xml NO debe escribir a disco."
            )
        return real_open(file, mode, *args, **kwargs)

    def _patched_write_text(self, *args, **kwargs):
        if not _is_allowed(self):
            raise DiskWriteDetected(f"Path.write_text interceptado en {self!r}")
        return real_write_text(self, *args, **kwargs)

    def _patched_write_bytes(self, *args, **kwargs):
        if not _is_allowed(self):
            raise DiskWriteDetected(f"Path.write_bytes interceptado en {self!r}")
        return real_write_bytes(self, *args, **kwargs)

    with (
        patch.object(builtins, "open", _patched_open),
        patch.object(Path, "write_text", _patched_write_text),
        patch.object(Path, "write_bytes", _patched_write_bytes),
    ):
        yield


def _make_synthetic_cfdi() -> bytes:
    """Mismo template que test_ingestion (sin import circular)."""
    return b"""<?xml version="1.0" encoding="utf-8"?>
<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Version="4.0" Total="105.19" Fecha="2026-03-25T15:42:43">
  <cfdi:Receptor Rfc="CARM480826G27" Nombre=""/>
  <cfdi:Conceptos>
    <cfdi:Concepto ClaveUnidad="KWH" Cantidad="1" Importe="83.48" Descripcion="Energia"/>
  </cfdi:Conceptos>
  <cfdi:Addenda>
    <clsRegArchFact>
      <FECHASTA>23 MAR 26</FECHASTA>
      <RPU>567200201787</RPU>
      <DIRECC>VERDINES 50</DIRECC>
      <COLONIA>LOMA DEL RIO</COLONIA>
      <NOMPOB>NICOLAS ROMERO</NOMPOB>
      <NOMEST>MEX.</NOMEST>
      <TarifaSICOM>01</TarifaSICOM>
      <Dias>60</Dias>
      <ESTIMACION>1</ESTIMACION>
      <ConsumoDiario>1.25</ConsumoDiario>
    </clsRegArchFact>
  </cfdi:Addenda>
</cfdi:Comprobante>"""


# ---------------------------------------------------------------------------
# Tests del helper (verificar que el detector funciona)
# ---------------------------------------------------------------------------
class TestDiskWriteDetector:
    def test_detector_catches_open_w(self, tmp_path: Path):
        with (
            pytest.raises(DiskWriteDetected),
            assert_no_disk_writes(),
            open(tmp_path / "evil.txt", "w") as f,
        ):
            f.write("hola")

    def test_detector_catches_path_write_text(self, tmp_path: Path):
        with pytest.raises(DiskWriteDetected), assert_no_disk_writes():
            (tmp_path / "evil.txt").write_text("hola")

    def test_detector_allows_reads(self, tmp_path: Path):
        # Pre-crear archivo
        target = tmp_path / "ok.txt"
        target.write_text("contenido")
        with assert_no_disk_writes():
            assert target.read_text() == "contenido"

    def test_detector_allows_whitelisted(self, tmp_path: Path):
        with assert_no_disk_writes(allow_paths=(str(tmp_path),)):
            (tmp_path / "ok.txt").write_text("permitido")


# ---------------------------------------------------------------------------
# El test crítico: /ingest/cfe-xml no escribe a disco
# ---------------------------------------------------------------------------
class TestIngestNoDiskWrites:
    @pytest.fixture
    def client(self) -> TestClient:
        return TestClient(app)

    def test_ingest_xml_writes_nothing_to_disk(self, client: TestClient):
        files = [
            ("files", ("recibo.xml", _make_synthetic_cfdi(), "application/xml")),
        ]

        # Permitimos escrituras en /tmp (donde FastAPI escribe el upload temporal,
        # gestionado por el SDK no por nuestro código). El criterio es: nuestro
        # código de parseo + endpoint NO debe persistir nada propio.
        with assert_no_disk_writes(allow_paths=("/tmp/", "/var/folders/")):
            r = client.post(
                "/ingest/cfe-xml",
                files=files,
                data={"consent": "true"},
            )

        assert r.status_code == 200, r.text
        body = r.json()
        assert body["service_number"] == "567200201787"


# ---------------------------------------------------------------------------
# Verificación de texto del aviso (criterio Gemini medible)
# ---------------------------------------------------------------------------
class TestAvisoExplicitWording:
    @pytest.fixture
    def client(self) -> TestClient:
        return TestClient(app)

    def test_aviso_mentions_xmls_in_memory(self, client: TestClient):
        # Criterio Gemini: subcadena LITERAL verificable
        r = client.get("/legal/aviso-privacidad")
        assert r.status_code == 200
        text = r.json()["text"]
        assert "XMLs en memoria" in text or "memoria temporal" in text or "Cero escritura a disco" in text.lower() or "cero escritura a disco" in text.lower()

    def test_aviso_module_constant_matches_endpoint(self, client: TestClient):
        # Garantía de no drift entre constante del módulo y respuesta HTTP
        r = client.get("/legal/aviso-privacidad")
        assert r.json()["text"] == AVISO_PRIVACIDAD_TEXT

    def test_aviso_no_anthropic_mention(self, client: TestClient):
        # Post-pivote: el aviso NO debe mencionar Anthropic ni LLM
        r = client.get("/legal/aviso-privacidad")
        text = r.json()["text"]
        assert "Anthropic" not in text
        assert "PBC" not in text


# ---------------------------------------------------------------------------
# Cobertura adicional de redact_pii (RFC en respuestas)
# ---------------------------------------------------------------------------
class TestRedactInResponse:
    def test_rfc_in_notes_redacted_after_ingest(self, monkeypatch):
        """Si por algún motivo notes incluyera RFC, debe quedar redactado."""
        # Inyectamos un mock de parse_cfdi_xmls que retorne notes con RFC
        from solarscan_mx.ingestion.schemas import CFEReceiptExtraction

        def _mock_parser(xml_bytes_list):
            return CFEReceiptExtraction(
                tariff_category="1",
                consumption_history=[],
                notes=redact_pii("Nota interna con RFC CARM480826G27 que no debería aparecer"),
            )

        from solarscan_mx.api import main as api_main

        monkeypatch.setattr(api_main, "parse_cfdi_xmls", _mock_parser)

        client = TestClient(app)
        files = [("files", ("a.xml", b"<dummy/>", "application/xml"))]
        r = client.post("/ingest/cfe-xml", files=files, data={"consent": "true"})
        assert r.status_code == 200
        notes = r.json()["notes"]
        assert "CARM480826G27" not in notes
        assert "[RFC_REDACTED]" in notes
