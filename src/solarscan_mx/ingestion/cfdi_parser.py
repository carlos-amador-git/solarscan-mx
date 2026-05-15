"""Parser local de CFDI CFE doméstico — `xml.etree` puro, sin LLM, sin red.

Parsea recibos XML descargados de app.cfe.mx Mi Espacio. Los XMLs son CFDI
4.0 estándar SAT con una addenda propietaria de CFE (`<clsRegArchFact>`) que
expone los campos eléctricos: días facturados, lectura estimada o no, días
del periodo, consumo diario, tarifa SICOM, dirección del servicio, RPU.

Diseñado agnóstico a la versión de CFDI: usa `_strip_ns` y matching por
nombre local de tag, así CFDI 3.3 y 4.0 funcionan con el mismo código.
"""

from __future__ import annotations

import re
import xml.etree.ElementTree as ET
from datetime import date, timedelta

from .privacy import redact_pii
from .schemas import (
    CFEReceiptExtraction,
    ConsumptionPeriod,
    TariffCategoryStr,
)

# Mapeo del campo `TarifaSICOM` de CFE (codigo SICOM oficial) → categoría.
# Validado contra XMLs reales de Nicolás Romero y la nomenclatura SAT/CFE.
SICOM_TO_TARIFF: dict[str, TariffCategoryStr] = {
    "01": "1",
    "02": "1A",
    "03": "1B",
    "04": "1C",
    "05": "1D",
    "06": "1E",
    "07": "1F",
}

_MONTHS_ES = [
    "ENE", "FEB", "MAR", "ABR", "MAY", "JUN",
    "JUL", "AGO", "SEP", "OCT", "NOV", "DIC",
]
_MONTH_ES_TO_NUM = {m: i + 1 for i, m in enumerate(_MONTHS_ES)}


class CFDIParseError(Exception):
    """Error recuperable parseando un XML CFDI."""


def _strip_ns(tag: str) -> str:
    """Quita el namespace de un tag XML. Hace el parser agnóstico a CFDI 3.3 vs 4.0."""
    return tag.split("}", 1)[-1] if "}" in tag else tag


def _find_addenda(root: ET.Element) -> ET.Element:
    for el in root.iter():
        if _strip_ns(el.tag) == "clsRegArchFact":
            return el
    raise CFDIParseError(
        "XML no contiene addenda CFE `clsRegArchFact` (¿es un CFDI de otro emisor?)"
    )


def _leaf_value(addenda: ET.Element, name: str) -> str | None:
    for child in addenda:
        if _strip_ns(child.tag) == name:
            v = (child.text or "").strip()
            return v or None
    return None


def _parse_fechasta(s: str) -> date | None:
    """`'23 MAR 26'` → `date(2026, 3, 23)`. Formato CFE en `FECHASTA`."""
    m = re.match(r"^(\d{1,2})\s+([A-Z]+)\s+(\d{2})$", s.strip().upper())
    if not m:
        return None
    day = int(m.group(1))
    month = _MONTH_ES_TO_NUM.get(m.group(2))
    if month is None:
        return None
    yy = int(m.group(3))
    year = 2000 + yy if yy < 80 else 1900 + yy
    try:
        return date(year, month, day)
    except ValueError:
        return None


def parse_cfdi_xml(xml_bytes: bytes) -> tuple[ConsumptionPeriod, dict]:
    """Parsea un XML CFDI de CFE → (período bimestral, metadata del cliente).

    Raises:
        CFDIParseError: si el XML no es CFDI CFE válido o falta data esencial.
    """
    if not xml_bytes:
        raise CFDIParseError("XML vacío")
    try:
        root = ET.fromstring(xml_bytes)
    except ET.ParseError as e:
        raise CFDIParseError(f"XML mal formado: {e}") from e

    if _strip_ns(root.tag) != "Comprobante":
        raise CFDIParseError(
            f"Root tag {_strip_ns(root.tag)!r} no es `Comprobante` CFDI"
        )

    total_str = root.attrib.get("Total")
    fecha_emision_str = root.attrib.get("Fecha", "")
    addenda = _find_addenda(root)

    fechasta_str = _leaf_value(addenda, "FECHASTA")
    period_end = _parse_fechasta(fechasta_str) if fechasta_str else None
    if period_end is None and fecha_emision_str:
        try:
            period_end = date.fromisoformat(fecha_emision_str.split("T")[0])
        except ValueError:
            period_end = None
    if period_end is None:
        raise CFDIParseError("XML sin FECHASTA ni Fecha válida — imposible ubicar bimestre")

    dias_str = _leaf_value(addenda, "Dias") or _leaf_value(addenda, "DIASXPERIODO1")
    estimacion_str = _leaf_value(addenda, "ESTIMACION")
    consumo_diario_str = _leaf_value(addenda, "ConsumoDiario")

    dias = int(dias_str) if dias_str and dias_str.isdigit() else None
    consumo_diario = float(consumo_diario_str) if consumo_diario_str else None
    kwh = round(consumo_diario * dias, 2) if (dias is not None and consumo_diario is not None) else None

    is_estimated = estimacion_str is not None and estimacion_str != "0"

    period_label = f"{_MONTHS_ES[period_end.month - 1]} {period_end.year}"

    period = ConsumptionPeriod(
        period_label=period_label,
        year=period_end.year,
        month_end=period_end.month,
        kwh=kwh,
        amount_mxn=float(total_str) if total_str else None,
        days_in_period=dias,
        is_estimated=is_estimated,
        data_source="xml_cfdi",
    )

    rpu = _leaf_value(addenda, "RPU")
    direcc = _leaf_value(addenda, "DIRECC")
    colonia = _leaf_value(addenda, "COLONIA")
    nompob = _leaf_value(addenda, "NOMPOB") or _leaf_value(addenda, "NOMPOBR")
    nomest = _leaf_value(addenda, "NOMEST") or _leaf_value(addenda, "NOMESTR")
    sicom = _leaf_value(addenda, "TarifaSICOM")

    address_parts = [p for p in (direcc, colonia, nompob, nomest) if p]
    address_raw = " ".join(address_parts) if address_parts else None

    tariff = SICOM_TO_TARIFF.get(sicom) if sicom else None

    metadata = {
        "service_number": rpu,
        "address_raw": address_raw,
        "municipality": nompob,
        "state": nomest.rstrip(".") if nomest else None,
        "tariff_category": tariff,
        "tariff_category_confidence": "high" if sicom else "low",
        "sicom": sicom,
        "period_end": period_end,
        "days_in_period": dias,
    }
    return period, metadata


def parse_cfdi_xmls(xml_bytes_list: list[bytes]) -> CFEReceiptExtraction:
    """Parsea hasta 6 XMLs CFDI → `CFEReceiptExtraction` con historial.

    El XML más reciente alimenta los campos `current_period_*` y la metadata
    del cliente. Los demás se ordenan en `consumption_history` (más reciente
    primero). El cálculo de `estimated_annual_kwh` aplica filtros del schema
    (excluye estimados y bimestres con días anómalos).
    """
    if not xml_bytes_list:
        raise CFDIParseError("Se requiere al menos 1 XML")
    if len(xml_bytes_list) > 6:
        raise CFDIParseError(f"Máximo 6 XMLs (recibí {len(xml_bytes_list)})")

    parsed = [parse_cfdi_xml(b) for b in xml_bytes_list]
    parsed.sort(key=lambda pm: pm[0].year * 100 + pm[0].month_end, reverse=True)

    periods = [p for p, _ in parsed]
    most_recent_meta = parsed[0][1]
    period_end = most_recent_meta["period_end"]
    days = most_recent_meta["days_in_period"] or 60

    try:
        period_start: date | None = period_end - timedelta(days=days - 1)
    except (TypeError, ValueError):
        period_start = None

    extraction = CFEReceiptExtraction(
        service_number=most_recent_meta["service_number"],
        address_raw=most_recent_meta["address_raw"],
        municipality=most_recent_meta["municipality"],
        state=most_recent_meta["state"],
        tariff_category=most_recent_meta["tariff_category"],
        tariff_category_confidence=most_recent_meta["tariff_category_confidence"],
        current_period_start=period_start,
        current_period_end=period_end,
        current_period_kwh=periods[0].kwh,
        current_period_amount_mxn=periods[0].amount_mxn,
        consumption_history=periods,
        missing_fields=[],
        notes=(
            f"Parseado de {len(xml_bytes_list)} XML CFDI local (sin LLM). "
            f"SICOM={most_recent_meta.get('sicom')}."
        ),
    )

    annual, conf = extraction.derive_annual_kwh()
    return extraction.model_copy(
        update={
            "estimated_annual_kwh": annual,
            "estimated_annual_kwh_confidence": conf,
            "notes": redact_pii(extraction.notes),
        }
    )
