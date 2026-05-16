"""Endpoint /lead — captura opcional de contacto para conectar con instalador.

## Compliance LFPDPPP

- **Consent obligatorio**: sin `consent_accepted=True` → HTTP 422
- **Sin storage por default**: el endpoint NO escribe a disco ni DB. Solo
  registra un evento en el logger (sin PII; los datos del usuario solo
  quedan en memoria durante la request)
- **Forwarding opcional vía env var**: si se define `SOLARSCAN_LEAD_FORWARD_EMAIL`,
  el endpoint envía SMTP en background. Hoy NO está activo. La política
  se aplica del lado del operador (Marx) y se documenta en el Aviso de
  Privacidad.
- **Aviso de Privacidad versionado**: el usuario debe confirmar haber
  leído `version` actual del Aviso (`/legal/aviso-privacidad`)

## Diseño del response

Aún sin storage, el response incluye un `lead_id` UUIDv4 para que el
usuario pueda referenciar el envío si llega a contactar manualmente al
operador. No tiene valor de tracking porque no persiste — pero da una
sensación de cierre al flujo.
"""

from __future__ import annotations

import logging
import uuid
from datetime import UTC, datetime

from pydantic import BaseModel, EmailStr, Field, model_validator

logger = logging.getLogger("solarscan.lead")


class LeadSubmission(BaseModel):
    """Datos opcionales del usuario para conectar con instalador.

    Al menos uno de `email` o `phone` es requerido (sino no hay canal de
    contacto). `consent_accepted` debe ser True.
    """

    name: str | None = Field(None, max_length=120)
    email: EmailStr | None = None
    phone: str | None = Field(
        None, min_length=7, max_length=20,
        description="Teléfono en formato libre. Validamos largo, no formato.",
    )
    state: str | None = Field(None, max_length=80)
    municipality: str | None = Field(None, max_length=80)
    capacity_kw: float | None = Field(None, gt=0, le=100)
    annual_kwh: float | None = Field(None, gt=0)
    message: str | None = Field(None, max_length=1000)
    consent_accepted: bool = Field(
        ..., description="Confirmación de Aviso de Privacidad. OBLIGATORIO."
    )
    privacy_notice_version: str = Field(
        ..., description="Versión del Aviso aceptado (ver /legal/aviso-privacidad)."
    )

    @model_validator(mode="after")
    def _at_least_one_contact(self) -> LeadSubmission:
        if not self.email and not self.phone:
            raise ValueError("Debes proporcionar email o teléfono para contactarte.")
        return self


class LeadAck(BaseModel):
    """Respuesta acknowledgement — NO confirma storage, solo recepción."""

    lead_id: str
    received_at: str
    storage: str = Field(
        ...,
        description="'memory_only' = no se persistió. 'forwarded' = se envió a operador.",
    )
    next_steps: str


def submit_lead(submission: LeadSubmission) -> LeadAck:
    """Procesa un lead opcional sin storage por default.

    - Genera lead_id UUIDv4
    - Loggea evento (sin PII)
    - Si hay forwarding configurado (env var), envía SMTP
    - Devuelve ack
    """
    if not submission.consent_accepted:
        raise ValueError(
            "El consent_accepted es obligatorio (Aviso de Privacidad LFPDPPP)."
        )

    lead_id = str(uuid.uuid4())
    received_at = datetime.now(UTC).isoformat(timespec="seconds")

    # Log evento sin PII: solo lead_id, capacidad, estado (no email/tel/nombre).
    logger.info(
        "Lead recibido (memoria, no persistido): id=%s capacity_kw=%s state=%s",
        lead_id,
        submission.capacity_kw,
        submission.state,
    )

    # Forwarding está intencionalmente OFF en MVP. Si en el futuro se activa,
    # debe hacerse aquí con la decisión LFPDPPP y env vars documentadas.
    storage = "memory_only"
    next_steps = (
        "Tu información NO fue almacenada. Para contactar instaladores "
        "verificados, revisa nuestra red en https://github.com/MarxCha/solarscan-mx#instaladores. "
        f"Tu referencia interna es {lead_id}."
    )

    return LeadAck(
        lead_id=lead_id,
        received_at=received_at,
        storage=storage,
        next_steps=next_steps,
    )
