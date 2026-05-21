"use client";

/**
 * VoiceCapture — Sprint K3 MVP.
 *
 * Botón compacto que abre un Dialog con captura por voz vía Web Speech API.
 * Extrae kWh / pago MXN / m² / tarifa con regex (voiceExtract.ts). Pushea
 * los datos al MapShellContext.pendingReceiptExtraction para que el form
 * los aplique vía el mismo pipeline que el ReceiptUploader.
 *
 * Compat:
 *  - Chrome/Edge desktop + Android: Web Speech API soportado.
 *  - Safari iOS/macOS: parcial (lo intentamos, fallback a mensaje).
 *  - Firefox: NO soportado en stable -> mensaje "usa Chrome/Edge".
 *
 * Privacidad: la transcripción ocurre via API del browser (Chrome la envía
 * a Google STT, Firefox/Edge a sus propios servicios). No mandamos a nuestro
 * backend. Documentado en el modal antes de pedir permiso.
 */
import { AlertCircle, Mic, MicOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useOptionalMapShell } from "@/components/MapShellContext";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { type CFEReceiptExtraction } from "@/lib/api";
import { PRIVACY_NOTICE_URL } from "@/lib/constants";
import {
  type ExtractedVoiceField,
  extractFromTranscript,
  hasUnresolvedAmbiguity,
  pickAnnualKwh,
  pickAreaM2,
  pickTariff,
  resolveAmbiguousKwh,
} from "@/lib/voiceExtract";

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionEvent) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
};

type SpeechRecognitionEvent = {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
};

type SpeechRecognitionErrorEvent = {
  error: string;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognition(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * L2.5-C P0.3 — Consentimiento expreso LFPDPPP para Web Speech API.
 *
 * El navegador (Chrome/Edge) envía audio a Google STT para transcribir.
 * LFPDPPP requiere opt-in afirmativo (no informativo) antes de transferir
 * datos de voz a terceros. Persistimos la elección para no re-pedirla
 * en cada sesión — el usuario revoca clicando "Olvidar consentimiento".
 */
const VOICE_CONSENT_KEY = "solarscan-voice-consent-v1";

function readConsent(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(VOICE_CONSENT_KEY) === "granted";
  } catch {
    return false;
  }
}

function writeConsent(granted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (granted) {
      window.localStorage.setItem(VOICE_CONSENT_KEY, "granted");
    } else {
      window.localStorage.removeItem(VOICE_CONSENT_KEY);
    }
  } catch {
    // ignore
  }
}

export function VoiceCapture({ locale }: { locale?: string }) {
  const t = useTranslations("voice");
  const mapShell = useOptionalMapShell();

  const [open, setOpen] = useState(false);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const [extracted, setExtracted] = useState<ExtractedVoiceField[]>([]);
  // P1.3: cuando hay kwhAmbiguous el usuario elige unidad; guardamos la
  // resolución por índice de la lista `extracted` para no perder otros campos.
  const [resolvedAmbiguity, setResolvedAmbiguity] = useState<
    Record<number, "monthly" | "bimonthly" | "annual">
  >({});

  const recRef = useRef<SpeechRecognitionLike | null>(null);

  // L2.5-C P0.3: consent expreso. `null` = aún no leído (SSR), true/false = decisión.
  const [consent, setConsent] = useState<boolean | null>(null);

  useEffect(() => {
    setSupported(getSpeechRecognition() != null);
    setConsent(readConsent());
  }, []);

  const stop = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
  }, []);

  const start = useCallback(() => {
    // L2.5-C P0.3: defensa en profundidad — sin consent expreso no se inicia
    // ni siquiera si alguien dispara el handler programáticamente.
    if (!readConsent()) return;
    const Ctor = getSpeechRecognition();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = locale === "en" ? "en-US" : "es-MX";
    rec.continuous = true;
    rec.interimResults = true;
    let final = "";
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) final += r[0].transcript + " ";
        else interim += r[0].transcript;
      }
      const full = (final + interim).trim();
      setTranscript(full);
      setExtracted(extractFromTranscript(full).fields);
      // Cada vez que cambia la extracción descartamos resoluciones previas
      // para no aplicar una unidad a un valor que ya cambió.
      setResolvedAmbiguity({});
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setError(t("denied"));
      } else if (e.error !== "no-speech" && e.error !== "aborted") {
        setError(t("errorGeneric"));
      }
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
    };
    recRef.current = rec;
    setError(null);
    setTranscript("");
    setExtracted([]);
    try {
      rec.start();
      setListening(true);
    } catch {
      setError(t("errorGeneric"));
    }
  }, [locale, t]);

  // Cierra el dialog -> detener captura activa.
  useEffect(() => {
    if (!open && listening) stop();
  }, [open, listening, stop]);

  // Aplica las resoluciones de ambigüedad sobre la lista extraída.
  const resolvedExtracted = extracted.map((f, i) => {
    if (f.kind !== "kwhAmbiguous") return f;
    const unit = resolvedAmbiguity[i];
    if (!unit) return f;
    return resolveAmbiguousKwh(f.value, unit);
  });

  const hasAmbiguity = hasUnresolvedAmbiguity(resolvedExtracted);

  const handleApply = () => {
    if (!mapShell) return;
    if (hasAmbiguity) return;
    const annualKwh = pickAnnualKwh(resolvedExtracted);
    const tariff = pickTariff(resolvedExtracted);
    const area = pickAreaM2(resolvedExtracted);

    if (annualKwh != null || tariff != null) {
      const ext: CFEReceiptExtraction = {
        service_number: null,
        address_raw: null,
        municipality: null,
        state: null,
        tariff_category:
          (tariff as CFEReceiptExtraction["tariff_category"]) ?? null,
        tariff_category_confidence: tariff != null ? "medium" : "low",
        current_period_start: null,
        current_period_end: null,
        current_period_kwh: null,
        current_period_amount_mxn: null,
        consumption_history: [],
        estimated_annual_kwh: annualKwh ?? null,
        estimated_annual_kwh_confidence: annualKwh != null ? "medium" : "low",
        missing_fields: [],
        notes: "Capturado por voz — heurística regex MVP",
      };
      mapShell.setPendingReceiptExtraction(ext);
    }

    if (area) {
      mapShell.setAreaRecommendation({
        area_m2: area.area_m2,
        panels: Math.round(area.kwp / 0.4),
        kwp: area.kwp,
      });
    }

    setOpen(false);
  };

  if (supported === false) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled
        aria-label={t("unsupported")}
        title={t("unsupported")}
      >
        <MicOff className="size-3.5" aria-hidden />
        {t("triggerShort")}
      </Button>
    );
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
      >
        <Mic className="size-3.5" aria-hidden />
        {t("triggerShort")}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("intro")}</DialogDescription>
          </DialogHeader>

          {error && (
            <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertCircle className="size-4" aria-hidden />
              {error}
            </div>
          )}

          <div className="space-y-4">
            {/* L2.5-C P0.3 — Consent expreso LFPDPPP */}
            <div className="rounded-md border border-amber-300 bg-amber-50/70 p-3 text-xs leading-relaxed">
              <label className="flex items-start gap-2 cursor-pointer">
                <Checkbox
                  checked={consent === true}
                  onCheckedChange={(checked) => {
                    const granted = checked === true;
                    setConsent(granted);
                    writeConsent(granted);
                  }}
                  aria-describedby="voice-consent-text"
                />
                <span id="voice-consent-text" className="text-amber-900/90">
                  {t.rich("consent.text", {
                    link: (chunks) => (
                      <a
                        href={PRIVACY_NOTICE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-2 font-medium hover:text-amber-700"
                      >
                        {chunks}
                      </a>
                    ),
                  })}
                </span>
              </label>
              {consent === true && (
                <button
                  type="button"
                  className="mt-2 text-[11px] text-amber-700 underline underline-offset-2 hover:text-amber-900"
                  onClick={() => {
                    setConsent(false);
                    writeConsent(false);
                  }}
                >
                  {t("consent.revoke")}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!listening ? (
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={start}
                  disabled={consent !== true}
                  aria-disabled={consent !== true}
                >
                  <Mic className="size-3.5" aria-hidden />
                  {t("start")}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={stop}
                >
                  <MicOff className="size-3.5" aria-hidden />
                  {t("stop")}
                </Button>
              )}
              {listening && (
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <span
                    aria-hidden
                    className="size-1.5 animate-pulse rounded-full bg-destructive"
                  />
                  {t("listening")}
                </span>
              )}
            </div>

            <div className="rounded-md border bg-muted/30 p-3">
              <div className="mb-1 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-widest text-muted-foreground">
                {t("transcript")}
              </div>
              <p className="min-h-[3rem] whitespace-pre-wrap text-sm leading-relaxed">
                {transcript || "…"}
              </p>
            </div>

            <div className="rounded-md border bg-muted/30 p-3">
              <div className="mb-2 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-widest text-muted-foreground">
                {t("extracted")}
              </div>
              {extracted.length === 0 ? (
                <p className="text-xs italic text-muted-foreground">
                  {t("extractedNone")}
                </p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {extracted.map((f, i) => {
                    if (f.kind === "kwhAmbiguous") {
                      const chosen = resolvedAmbiguity[i];
                      return (
                        <li
                          key={i}
                          className="rounded-md border border-amber-300 bg-amber-50 p-3"
                        >
                          <div className="flex items-start gap-2">
                            <span aria-hidden className="text-amber-600">
                              ?
                            </span>
                            <span className="font-medium">
                              {t("ambiguous.question", {
                                value: f.value.toLocaleString("es-MX"),
                              })}
                            </span>
                          </div>
                          <div
                            role="radiogroup"
                            aria-label={t("ambiguous.aria")}
                            className="mt-2 flex flex-wrap gap-2"
                          >
                            {f.candidate_units.map((u) => {
                              const projected =
                                u === "monthly"
                                  ? f.value * 12
                                  : u === "bimonthly"
                                    ? f.value * 6
                                    : f.value;
                              return (
                                <Button
                                  key={u}
                                  type="button"
                                  variant={chosen === u ? "default" : "outline"}
                                  size="sm"
                                  role="radio"
                                  aria-checked={chosen === u}
                                  onClick={() =>
                                    setResolvedAmbiguity((prev) => ({
                                      ...prev,
                                      [i]: u,
                                    }))
                                  }
                                >
                                  {t(`ambiguous.unit.${u}`, {
                                    projected:
                                      projected.toLocaleString("es-MX"),
                                  })}
                                </Button>
                              );
                            })}
                          </div>
                        </li>
                      );
                    }
                    return (
                      <li key={i} className="flex gap-2">
                        <span aria-hidden className="text-emerald-600">
                          ✓
                        </span>
                        <span>{describeField(f, t)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
              {hasAmbiguity && (
                <p
                  role="status"
                  className="text-xs text-amber-700"
                >
                  {t("ambiguous.applyDisabled")}
                </p>
              )}
              <div className="flex justify-end gap-2 sm:ml-auto">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setOpen(false)}
                >
                  {t("discard")}
                </Button>
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  disabled={extracted.length === 0 || hasAmbiguity}
                  onClick={handleApply}
                >
                  {t("apply")}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function describeField(
  f: ExtractedVoiceField,
  t: ReturnType<typeof useTranslations<"voice">>,
): string {
  switch (f.kind) {
    case "annualKwh":
      return t("field.annualKwh", { value: f.value.toLocaleString("es-MX") });
    case "monthlyKwh":
      return t("field.monthlyKwh", {
        value: f.value.toLocaleString("es-MX"),
        annual: f.annual.toLocaleString("es-MX"),
      });
    case "bimonthlyKwh":
      return t("field.bimonthlyKwh", {
        value: f.value.toLocaleString("es-MX"),
        annual: f.annual.toLocaleString("es-MX"),
      });
    case "monthlyMxn":
      return t("field.monthlyMxn", {
        value: f.value.toLocaleString("es-MX"),
        kwh: f.estimatedKwh.toLocaleString("es-MX"),
        tariff: f.tariffAssumed,
      });
    case "kwhAmbiguous":
      // Renderizamos kwhAmbiguous con UI dedicada en el listado; este caso
      // existe para que TypeScript tenga exhaustividad. Si llegara aquí, lo
      // mostramos como fallback informativo.
      return t("field.kwhAmbiguousFallback", {
        value: f.value.toLocaleString("es-MX"),
      });
    case "areaM2":
      return t("field.areaM2", {
        value: f.value.toString(),
        kwp: f.estimatedKwp.toFixed(1),
      });
    case "tariff":
      return t("field.tariff", { code: f.code });
  }
}
