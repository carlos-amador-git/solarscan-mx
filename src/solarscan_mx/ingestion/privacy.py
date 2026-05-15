"""Aviso de Privacidad LFPDPPP — texto legal y modelo de respuesta.

Cumplimiento de la Ley Federal de Protección de Datos Personales en Posesión
de los Particulares (LFPDPPP, México). Marco aplicable cuando se procesan
XML CFDI de CFE que contienen datos personales (nombre, RFC del receptor,
RPU, dirección de servicio).
"""

from __future__ import annotations

import re

from pydantic import BaseModel

# RFC mexicano persona física (4 letras + 6 dígitos + 3 alfanum) o moral
# (3 + 6 + 3). Permite Ñ y &. Anclado a límites de palabra.
_RFC_PATTERN = re.compile(
    r"\b[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}\b",
    re.IGNORECASE,
)


def redact_pii(text: str | None) -> str | None:
    """Redacta PII en texto libre antes de logs o persistencia.

    Cubre: RFC mexicano. La dirección, nombre y RPU NO se redactan porque son
    datos cuyo procesamiento el usuario consintió en finalidades primarias del
    aviso LFPDPPP; el RFC del receptor no está listado en finalidades y no
    debe filtrarse a logs.
    """
    if text is None:
        return None
    return _RFC_PATTERN.sub("[RFC_REDACTED]", text)


AVISO_PRIVACIDAD_TEXT = """\
AVISO DE PRIVACIDAD — solarscan-mx (preliminar, MVP)

Conforme a la Ley Federal de Protección de Datos Personales en Posesión de
los Particulares (LFPDPPP) de México y su Reglamento.

Responsable: MD Consultoría TI, S. de R.L. de C.V.
Contacto: marx@mdconsultoria.mx

Datos personales recabados al usar el servicio de "Subir mis recibos CFE":
- Nombre del titular del servicio (visible en el XML CFDI)
- RFC del receptor (visible en el XML CFDI)
- Dirección de suministro (calle, colonia, municipio, estado)
- Número de servicio (RPU)
- Datos de consumo eléctrico históricos (kWh, monto, días facturados)

Finalidades primarias (sin las cuales el servicio no opera):
1) Extraer la categoría tarifaria CFE y el consumo anual estimado para
   calcular potencial fotovoltaico y ahorro económico aproximado.

Finalidades secundarias: ninguna. NO se realiza análisis de marketing,
perfilamiento ni venta de datos.

Tratamiento de los XML CFDI (política de retención):
- Los XMLs en memoria durante la petición HTTP. Cero escritura a disco.
- NO se almacenan en base de datos, NO se transmiten a ningún proveedor
  externo. El parseo es 100% local con `xml.etree` (stdlib Python).
- Una vez devuelto el JSON estructurado al cliente, los bytes del XML se
  liberan de memoria al terminar la petición.
- Verificable técnicamente: hay un test que parchea `open()` y `Path.write_*`
  durante un POST a `/ingest/cfe-xml` y exige cero escrituras.
- En logs el RFC del receptor se redacta automáticamente (`redact_pii`).
- El nombre completo del titular y la dirección NO se redactan en respuestas
  porque son datos cuyo procesamiento el usuario consintió en finalidades
  primarias del aviso.

Transferencias internacionales: ninguna en el flujo de ingesta. Los datos
permanecen en infraestructura de cómputo del Responsable durante la sesión.

Derechos ARCO:
El titular puede ejercer sus derechos de Acceso, Rectificación, Cancelación
y Oposición enviando correo a marx@mdconsultoria.mx.

Versión: 2026-05-08. Este aviso puede modificarse; la versión vigente
estará disponible en /legal/aviso-privacidad.
"""


class AvisoPrivacidad(BaseModel):
    version: str
    text: str
    contact_email: str
