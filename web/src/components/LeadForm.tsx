"use client";

/**
 * LeadForm — Sprint B3.
 *
 * Form opcional al final de los resultados para conectar con instalador.
 * LFPDPPP compliant:
 *   - Consent obligatorio (checkbox)
 *   - El response del backend indica `storage='memory_only'` por default
 *   - Mensaje al usuario es explícito: NO almacenamos por default
 *
 * Solo se muestra si el cálculo arrojó resultados; si el usuario lo
 * cierra después de enviar, el lead_id sigue accesible como referencia.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type LeadAck, type LeadSubmission, postLead } from "@/lib/api";
import { PRIVACY_NOTICE_URL, PRIVACY_NOTICE_VERSION } from "@/lib/constants";

type Props = {
  initialCapacityKw?: number;
  initialAnnualKwh?: number;
};

export function LeadForm({ initialCapacityKw, initialAnnualKwh }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [state, setState] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [ack, setAck] = useState<LeadAck | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!consent) {
      setError("Debes aceptar el Aviso de Privacidad para enviar tus datos.");
      return;
    }
    if (!email && !phone) {
      setError("Proporciona email o teléfono para que podamos contactarte.");
      return;
    }
    setSubmitting(true);
    try {
      const payload: LeadSubmission = {
        name: name || null,
        email: email || null,
        phone: phone || null,
        state: state || null,
        capacity_kw: initialCapacityKw ?? null,
        annual_kwh: initialAnnualKwh ?? null,
        message: message || null,
        consent_accepted: true,
        privacy_notice_version: PRIVACY_NOTICE_VERSION,
      };
      const response = await postLead(payload);
      setAck(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setSubmitting(false);
    }
  }

  if (ack) {
    return (
      <div className="space-y-2 rounded-md border border-emerald-200 bg-emerald-50/60 p-4">
        <div className="text-xs uppercase tracking-widest text-emerald-900">
          Gracias por tu interés
        </div>
        <p className="text-sm text-emerald-900">{ack.next_steps}</p>
        <p className="text-[10px] text-emerald-800/70">
          Política de datos: {ack.storage === "memory_only"
            ? "tus datos NO fueron persistidos en este servidor."
            : "tus datos fueron enviados al operador para contactarte."}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-md border bg-muted/20 p-4"
      aria-labelledby="lead-form-heading"
    >
      <h3 id="lead-form-heading" className="text-sm font-medium">
        ¿Quieres conectar con un instalador? (opcional)
      </h3>
      <p className="text-xs text-muted-foreground">
        Form opcional. Compartirás tus datos solo si decides enviarlos. Sin
        consentimiento, no guardamos nada.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="lead-name" className="text-xs">Nombre</Label>
          <Input
            id="lead-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="lead-state" className="text-xs">Estado</Label>
          <Input
            id="lead-state"
            value={state}
            onChange={(e) => setState(e.target.value)}
            autoComplete="address-level1"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="lead-email" className="text-xs">Email</Label>
          <Input
            id="lead-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="lead-phone" className="text-xs">Teléfono</Label>
          <Input
            id="lead-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            autoComplete="tel"
          />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="lead-message" className="text-xs">Mensaje (opcional)</Label>
        <textarea
          id="lead-message"
          value={message}
          maxLength={1000}
          onChange={(e) => setMessage(e.target.value)}
          className="min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          placeholder="Ej. Me interesa una cotización para mi casa en Nicolás Romero…"
        />
      </div>
      <div className="flex items-start gap-2">
        <Checkbox
          id="lead-consent"
          checked={consent}
          onCheckedChange={(c) => setConsent(c === true)}
        />
        <Label
          htmlFor="lead-consent"
          className="text-xs leading-relaxed text-muted-foreground"
        >
          Acepto el tratamiento de mis datos según el{" "}
          <a
            href={PRIVACY_NOTICE_URL}
            className="underline hover:text-foreground"
            target="_blank"
            rel="noopener noreferrer"
          >
            Aviso de Privacidad
          </a>{" "}
          (LFPDPPP v{PRIVACY_NOTICE_VERSION}). Sin storage por default.
        </Label>
      </div>
      {error && <div className="text-xs text-destructive">{error}</div>}
      <Button type="submit" disabled={submitting} size="sm">
        {submitting ? "Enviando…" : "Enviar"}
      </Button>
    </form>
  );
}
