"""Tests para ingesta CFE — parser CFDI local + endpoint /ingest/cfe-xml.

Cero pegan a APIs externas. Cero secrets. 100% reproducible.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from solarscan_mx.api.main import app
from solarscan_mx.ingestion.cfdi_parser import (
    SICOM_TO_TARIFF,
    CFDIParseError,
    parse_cfdi_xml,
    parse_cfdi_xmls,
)
from solarscan_mx.ingestion.privacy import redact_pii
from solarscan_mx.ingestion.schemas import CFEReceiptExtraction

# ---------------------------------------------------------------------------
# Fixture real: XML de Juliana1950 / MAR 2026 / RPU 567200201787 (gitignored).
# Si no está disponible (CI fresco), tests E2E reales se saltan; los unitarios
# usan XMLs sintéticos.
# ---------------------------------------------------------------------------
REAL_XML_PATH = Path(__file__).resolve().parents[1] / "fixtures" / "cfdi" / "cfdi_c1_mar2026.xml"
HAS_REAL_XML = REAL_XML_PATH.is_file()


# ---------------------------------------------------------------------------
# XMLs sintéticos para tests deterministas (CFDI 4.0 y 3.3, ambos con la
# misma addenda CFE — el parser debe ser agnóstico de versión).
# ---------------------------------------------------------------------------
def _make_synthetic_cfdi(
    *,
    version: str = "4.0",
    cfdi_namespace: str = "http://www.sat.gob.mx/cfd/4",
    total: float = 105.19,
    fecha: str = "2026-03-25T15:42:43",
    fechasta: str = "23 MAR 26",
    rpu: str = "567200201787",
    direcc: str = "VERDINES 50",
    colonia: str = "LOMA DEL RIO",
    nompob: str = "NICOLAS ROMERO",
    nomest: str = "MEX.",
    sicom: str = "01",
    dias: int = 60,
    estimacion: str = "1",
    consumo_diario: float = 1.25,
) -> bytes:
    return f"""<?xml version="1.0" encoding="utf-8"?>
<cfdi:Comprobante xmlns:cfdi="{cfdi_namespace}" Version="{version}" Total="{total}" Fecha="{fecha}">
  <cfdi:Receptor Rfc="CARM480826G27" Nombre=""/>
  <cfdi:Conceptos>
    <cfdi:Concepto ClaveUnidad="KWH" Cantidad="1" Importe="83.48" Descripcion="Energia"/>
  </cfdi:Conceptos>
  <cfdi:Addenda>
    <clsRegArchFact>
      <FECHASTA>{fechasta}</FECHASTA>
      <RPU>{rpu}</RPU>
      <DIRECC>{direcc}</DIRECC>
      <COLONIA>{colonia}</COLONIA>
      <NOMPOB>{nompob}</NOMPOB>
      <NOMEST>{nomest}</NOMEST>
      <TarifaSICOM>{sicom}</TarifaSICOM>
      <Dias>{dias}</Dias>
      <ESTIMACION>{estimacion}</ESTIMACION>
      <ConsumoDiario>{consumo_diario}</ConsumoDiario>
    </clsRegArchFact>
  </cfdi:Addenda>
</cfdi:Comprobante>""".encode()


# ---------------------------------------------------------------------------
# Tests del parser (unitarios)
# ---------------------------------------------------------------------------
class TestParseCfdiXml:
    def test_synthetic_cfdi_4_0_basic(self):
        period, meta = parse_cfdi_xml(_make_synthetic_cfdi())
        assert period.kwh == 75.0  # 1.25 × 60
        assert period.amount_mxn == 105.19
        assert period.days_in_period == 60
        assert period.is_estimated is True
        assert period.data_source == "xml_cfdi"
        assert period.year == 2026
        assert period.month_end == 3
        assert period.period_label == "MAR 2026"
        assert meta["service_number"] == "567200201787"
        assert meta["municipality"] == "NICOLAS ROMERO"
        assert meta["state"] == "MEX"
        assert meta["tariff_category"] == "1"
        assert meta["tariff_category_confidence"] == "high"

    def test_cfdi_3_3_namespace_works(self):
        # Misma addenda, namespace CFDI 3.3 → debe funcionar igual
        xml = _make_synthetic_cfdi(
            version="3.3",
            cfdi_namespace="http://www.sat.gob.mx/cfd/3",
        )
        period, meta = parse_cfdi_xml(xml)
        assert period.kwh == 75.0
        assert meta["tariff_category"] == "1"

    def test_estimated_false_when_estimacion_zero(self):
        period, _ = parse_cfdi_xml(_make_synthetic_cfdi(estimacion="0"))
        assert period.is_estimated is False

    def test_estimated_true_for_acumulado(self):
        # ESTIMACION=5 (acumulado) → is_estimated=True (lo filtra el schema)
        period, _ = parse_cfdi_xml(
            _make_synthetic_cfdi(estimacion="5", dias=182, consumo_diario=1.24, fechasta="23 JUL 25")
        )
        assert period.is_estimated is True
        assert period.days_in_period == 182
        assert period.year == 2025
        assert period.month_end == 7

    def test_all_tariff_sicom_codes_map(self):
        for sicom, expected in SICOM_TO_TARIFF.items():
            period, meta = parse_cfdi_xml(_make_synthetic_cfdi(sicom=sicom))
            assert meta["tariff_category"] == expected, f"SICOM {sicom}"

    def test_unknown_sicom_keeps_none(self):
        _, meta = parse_cfdi_xml(_make_synthetic_cfdi(sicom="99"))
        assert meta["tariff_category"] is None

    def test_address_concatenated(self):
        _, meta = parse_cfdi_xml(_make_synthetic_cfdi())
        assert meta["address_raw"] == "VERDINES 50 LOMA DEL RIO NICOLAS ROMERO MEX."

    def test_empty_bytes_raises(self):
        with pytest.raises(CFDIParseError, match="vacío"):
            parse_cfdi_xml(b"")

    def test_malformed_xml_raises(self):
        with pytest.raises(CFDIParseError, match="mal formado"):
            parse_cfdi_xml(b"<not-xml")

    def test_non_cfdi_root_raises(self):
        xml = b'<?xml version="1.0"?><root/>'
        with pytest.raises(CFDIParseError, match="Comprobante"):
            parse_cfdi_xml(xml)

    def test_no_addenda_raises(self):
        xml = (
            b'<?xml version="1.0"?>'
            b'<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Total="100" Fecha="2026-01-01"/>'
        )
        with pytest.raises(CFDIParseError, match="addenda"):
            parse_cfdi_xml(xml)

    def test_fallback_fecha_emision_when_no_fechasta(self):
        # Sin FECHASTA pero con Fecha del CFDI → debe caer al fallback
        xml = _make_synthetic_cfdi(fechasta="").replace(b"<FECHASTA></FECHASTA>", b"")
        # Quitar FECHASTA del XML para forzar el fallback
        xml = re.sub(rb"<FECHASTA>[^<]*</FECHASTA>", b"", xml)
        period, _ = parse_cfdi_xml(xml)
        assert period.year == 2026  # de Fecha=2026-03-25
        assert period.month_end == 3

    def test_fechasta_invalid_format_falls_back(self):
        xml = _make_synthetic_cfdi(fechasta="not-a-date")
        period, _ = parse_cfdi_xml(xml)
        # Cae a fecha de emisión 2026-03-25
        assert period.year == 2026

    def test_fechasta_unknown_month_falls_back(self):
        xml = _make_synthetic_cfdi(fechasta="23 ZZZ 26")
        period, _ = parse_cfdi_xml(xml)
        assert period.year == 2026  # cae a Fecha

    def test_fechasta_invalid_day_falls_back(self):
        # Día 32 → date() levanta ValueError → fallback a Fecha
        xml = _make_synthetic_cfdi(fechasta="32 MAR 26")
        period, _ = parse_cfdi_xml(xml)
        assert period.year == 2026  # de Fecha

    def test_no_date_at_all_raises(self):
        # Sin FECHASTA y sin Fecha (CFDI roto) → CFDIParseError
        xml = re.sub(rb' Fecha="[^"]*"', b"", _make_synthetic_cfdi())
        xml = re.sub(rb"<FECHASTA>[^<]*</FECHASTA>", b"", xml)
        with pytest.raises(CFDIParseError, match="ubicar bimestre"):
            parse_cfdi_xml(xml)

    def test_invalid_fecha_iso_falls_through(self):
        # Fecha mal formada en CFDI raíz + sin FECHASTA → raise
        xml = _make_synthetic_cfdi().replace(
            b'Fecha="2026-03-25T15:42:43"', b'Fecha="not-iso"'
        )
        xml = re.sub(rb"<FECHASTA>[^<]*</FECHASTA>", b"", xml)
        with pytest.raises(CFDIParseError, match="ubicar bimestre"):
            parse_cfdi_xml(xml)

    def test_dias_non_digit_falls_back_to_diasxperiodo1(self):
        # Si Dias no es dígito y no hay DIASXPERIODO1, dias=None
        xml = _make_synthetic_cfdi().replace(
            b"<Dias>60</Dias>", b"<Dias>abc</Dias>"
        )
        period, _ = parse_cfdi_xml(xml)
        assert period.days_in_period is None
        assert period.kwh is None  # sin Dias no hay kWh

    @pytest.mark.skipif(not HAS_REAL_XML, reason="XML real no disponible (gitignored)")
    def test_real_xml_c1_mar2026(self):
        period, meta = parse_cfdi_xml(REAL_XML_PATH.read_bytes())
        assert period.kwh == 75.0
        assert period.amount_mxn == pytest.approx(105.19)
        assert period.days_in_period == 60
        assert period.is_estimated is True
        assert period.year == 2026
        assert period.month_end == 3
        assert meta["service_number"] == "567200201787"
        assert meta["municipality"] == "NICOLAS ROMERO"
        assert meta["tariff_category"] == "1"


# ---------------------------------------------------------------------------
# Tests de aggregator multi-XML
# ---------------------------------------------------------------------------
class TestParseCfdiXmls:
    def _c1_six_xmls(self) -> list[bytes]:
        # Reproduce los 6 bimestres de C1 (Juliana1950) según JSON ground truth.
        return [
            _make_synthetic_cfdi(fechasta="23 MAR 26", dias=60, consumo_diario=1.25, estimacion="1", total=105.19),
            _make_synthetic_cfdi(fechasta="22 ENE 26", dias=59, consumo_diario=0.64, estimacion="0", total=60.89),
            _make_synthetic_cfdi(fechasta="23 NOV 25", dias=62, consumo_diario=0.80, estimacion="0", total=60.45),
            _make_synthetic_cfdi(fechasta="23 SEP 25", dias=62, consumo_diario=0.66, estimacion="0", total=60.01),
            _make_synthetic_cfdi(fechasta="23 JUL 25", dias=182, consumo_diario=1.24, estimacion="5", total=150.62),
            _make_synthetic_cfdi(fechasta="23 MAY 25", dias=59, consumo_diario=0.15, estimacion="1", total=59.13),
        ]

    def test_c1_6_xmls_filtered_annual(self):
        # Limpios: ENE (37.76), NOV (49.6), SEP (40.92) → avg=42.76 × 6 = 256.56
        result = parse_cfdi_xmls(self._c1_six_xmls())
        assert isinstance(result, CFEReceiptExtraction)
        assert len(result.consumption_history) == 6
        assert result.consumption_history[0].period_label == "MAR 2026"
        assert result.consumption_history[-1].period_label == "MAY 2025"
        assert result.estimated_annual_kwh == pytest.approx(256.56, abs=0.5)
        assert result.estimated_annual_kwh_confidence == "medium"

    def test_single_xml_works(self):
        result = parse_cfdi_xmls([_make_synthetic_cfdi()])
        assert len(result.consumption_history) == 1
        # 1 estimado → 0 limpios → fallback raw, low
        assert result.estimated_annual_kwh_confidence == "low"

    def test_empty_list_raises(self):
        with pytest.raises(CFDIParseError, match="al menos 1"):
            parse_cfdi_xmls([])

    def test_too_many_xmls_raises(self):
        many = [_make_synthetic_cfdi() for _ in range(7)]
        with pytest.raises(CFDIParseError, match="Máximo 6"):
            parse_cfdi_xmls(many)

    def test_orders_most_recent_first(self):
        old = _make_synthetic_cfdi(fechasta="23 MAY 25")
        new = _make_synthetic_cfdi(fechasta="23 MAR 26")
        result = parse_cfdi_xmls([old, new])
        assert result.consumption_history[0].period_label == "MAR 2026"
        assert result.consumption_history[1].period_label == "MAY 2025"

    def test_redacts_rfc_in_notes(self):
        # El RFC del receptor está en el XML; el parser pone notes con SICOM,
        # no debe filtrarse RFC, pero por defensa redact_pii corre.
        result = parse_cfdi_xmls([_make_synthetic_cfdi()])
        assert "CARM480826G27" not in (result.notes or "")


# ---------------------------------------------------------------------------
# Tests de redact_pii
# ---------------------------------------------------------------------------
class TestRedactPII:
    def test_redacts_persona_fisica_rfc(self):
        assert redact_pii("RFC: CARM480826G27 cliente") == "RFC: [RFC_REDACTED] cliente"

    def test_redacts_persona_moral_rfc(self):
        assert redact_pii("Empresa MDC121212XYZ aquí") == "Empresa [RFC_REDACTED] aquí"

    def test_handles_none(self):
        assert redact_pii(None) is None

    def test_handles_empty(self):
        assert redact_pii("") == ""

    def test_does_not_match_arbitrary_strings(self):
        assert redact_pii("abc 123 xyz") == "abc 123 xyz"


# ---------------------------------------------------------------------------
# Tests del endpoint /legal/aviso-privacidad
# ---------------------------------------------------------------------------
class TestEndpointPrivacy:
    @pytest.fixture
    def client(self) -> TestClient:
        return TestClient(app)

    def test_aviso_privacidad_accessible(self, client):
        r = client.get("/legal/aviso-privacidad")
        assert r.status_code == 200
        body = r.json()
        assert "LFPDPPP" in body["text"]
        # El nuevo texto NO menciona Anthropic (parseo es local)
        assert "Anthropic" not in body["text"]
        assert body["contact_email"]


# ---------------------------------------------------------------------------
# Tests del endpoint /ingest/cfe-xml
# ---------------------------------------------------------------------------
class TestEndpointIngestXml:
    @pytest.fixture
    def client(self) -> TestClient:
        return TestClient(app)

    def _upload(self, client: TestClient, xmls: list[bytes], consent: bool = True):
        files = [
            ("files", (f"recibo_{i}.xml", xml, "application/xml"))
            for i, xml in enumerate(xmls)
        ]
        return client.post(
            "/ingest/cfe-xml",
            files=files,
            data={"consent": str(consent).lower()},
        )

    def test_consent_required(self, client):
        r = self._upload(client, [_make_synthetic_cfdi()], consent=False)
        assert r.status_code == 422
        assert "Aviso de Privacidad" in r.json()["detail"]

    def test_invalid_content_type(self, client):
        files = [("files", ("a.txt", b"hola", "text/plain"))]
        r = client.post("/ingest/cfe-xml", files=files, data={"consent": "true"})
        assert r.status_code == 415

    def test_no_files_rejected(self, client):
        # FastAPI rechaza por parsing antes de llegar al handler — 422 está bien
        r = client.post("/ingest/cfe-xml", data={"consent": "true"})
        assert r.status_code in (422,)

    def test_too_many_xmls(self, client):
        xmls = [_make_synthetic_cfdi() for _ in range(7)]
        r = self._upload(client, xmls)
        assert r.status_code == 422
        assert "Máximo 6" in r.json()["detail"]

    def test_happy_path_single_xml(self, client):
        r = self._upload(client, [_make_synthetic_cfdi()])
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["service_number"] == "567200201787"
        assert body["tariff_category"] == "1"
        assert body["municipality"] == "NICOLAS ROMERO"
        assert len(body["consumption_history"]) == 1

    def test_happy_path_multi_xml_filters_annual(self, client):
        xmls = [
            _make_synthetic_cfdi(fechasta="23 MAR 26", dias=60, consumo_diario=1.25, estimacion="1", total=105.19),
            _make_synthetic_cfdi(fechasta="22 ENE 26", dias=59, consumo_diario=0.64, estimacion="0", total=60.89),
            _make_synthetic_cfdi(fechasta="23 NOV 25", dias=62, consumo_diario=0.80, estimacion="0", total=60.45),
            _make_synthetic_cfdi(fechasta="23 SEP 25", dias=62, consumo_diario=0.66, estimacion="0", total=60.01),
        ]
        r = self._upload(client, xmls)
        assert r.status_code == 200
        body = r.json()
        # 3 limpios (ENE, NOV, SEP) → medium
        assert body["estimated_annual_kwh_confidence"] == "medium"
        assert body["estimated_annual_kwh"] == pytest.approx(256.56, abs=0.5)

    def test_malformed_xml_returns_422(self, client):
        r = self._upload(client, [b"<not-xml-at-all"])
        assert r.status_code == 422
        assert "mal formado" in r.json()["detail"].lower() or "comprobante" in r.json()["detail"].lower()


# ---------------------------------------------------------------------------
# P0.5 — Cadena ingesta → /estimate
# ---------------------------------------------------------------------------
class TestChainIngestToEstimate:
    """Valida que la salida del parser CFDI alimenta correctamente /estimate.

    Nota: /estimate llama a PVGIS real. Para tests rápidos mockeamos `get_tmy`
    y `simulate_annual` con valores fijos — solo nos interesa que la cadena
    pase los datos correctos, no el cálculo PV (eso ya está testeado en otros).
    """

    @pytest.fixture
    def client(self, monkeypatch) -> TestClient:
        # Mockear PVGIS para no pegar API externa durante este test
        from solarscan_mx.api import main as api_main

        class _PVResult:
            annual_kwh = 9000.0
            specific_yield_kwh_per_kw = 1800.0
            capacity_factor = 0.205
            # L3 — backwards compat con el nuevo campo opcional.
            monthly_kwh: tuple[float, ...] = ()

        monkeypatch.setattr(api_main, "get_tmy", lambda lat, lon: object())
        monkeypatch.setattr(api_main, "simulate_annual", lambda lat, lon, sys, tmy: _PVResult())
        return TestClient(app)

    def _ingest_and_estimate(self, client: TestClient, xmls: list[bytes]) -> dict:
        files = [("files", (f"r{i}.xml", x, "application/xml")) for i, x in enumerate(xmls)]
        r1 = client.post(
            "/ingest/cfe-xml", files=files, data={"consent": "true"}
        )
        assert r1.status_code == 200, r1.text
        ingest = r1.json()

        # Cadena: usar tariff_category + estimated_annual_kwh para /estimate
        payload = {
            "lat": 19.6,  # Nicolás Romero
            "lon": -99.32,
            "capacity_kw": 5.0,
            "tilt_deg": 20.0,
            "azimuth_deg": 180.0,
            "annual_consumption_kwh": ingest["estimated_annual_kwh"] or 600.0,
            "tariff_category": ingest["tariff_category"],
        }
        r2 = client.post("/estimate", json=payload)
        assert r2.status_code == 200, r2.text
        return r2.json()

    def test_chain_c1_low_consumption(self, client):
        xmls = [
            _make_synthetic_cfdi(fechasta="22 ENE 26", dias=59, consumo_diario=0.64, estimacion="0", total=60.89),
            _make_synthetic_cfdi(fechasta="23 NOV 25", dias=62, consumo_diario=0.80, estimacion="0", total=60.45),
            _make_synthetic_cfdi(fechasta="23 SEP 25", dias=62, consumo_diario=0.66, estimacion="0", total=60.01),
        ]
        body = self._ingest_and_estimate(client, xmls)
        assert body["pv"]["annual_kwh"] > 0
        # C1 es consumo bajo (~256 kWh/año) y tarifa 1 → ahorro positivo
        assert body["economics"]["tariff_category"] == "1"
        assert body["economics"]["annual_savings_mxn"] is not None

    def test_chain_c2_high_consumption(self, client):
        # C2 ~270 kWh/bimestre × 6 → ~1622 kWh/año
        xmls = [
            _make_synthetic_cfdi(fechasta="23 MAR 26", dias=60, consumo_diario=6.20, estimacion="0", total=890.0),
            _make_synthetic_cfdi(fechasta="23 SEP 25", dias=62, consumo_diario=4.24, estimacion="0", total=344.72),
            _make_synthetic_cfdi(fechasta="23 JUL 25", dias=62, consumo_diario=3.83, estimacion="0", total=305.99),
            _make_synthetic_cfdi(fechasta="23 MAY 25", dias=59, consumo_diario=3.55, estimacion="0", total=263.51),
        ]
        body = self._ingest_and_estimate(client, xmls)
        assert body["economics"]["tariff_category"] == "1"
        # Distinto a C1 → demuestra que la cadena propaga el dato real
        assert body["economics"]["annual_bill_without_pv_mxn"] > 0
