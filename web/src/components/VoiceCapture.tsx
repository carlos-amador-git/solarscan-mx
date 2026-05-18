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
import { type CFEReceiptExtraction } from "@/lib/api";
import {
  type ExtractedVoiceField,
  extractFromTranscript,
  pickAnnualKwh,
  pickAreaM2,
  pickTariff,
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

export function VoiceCapture({ locale }: { locale?: string }) {
  const t = useTranslations("voice");
  const mapShell = useOptionalMapShell();

  const [open, setOpen] = useState(false);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const [extracted, setExtracted] = useState<ExtractedVoiceField[]>([]);

  const recRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    setSupported(getSpeechRecognition() != null);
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

  const handleApply = () => {
    if (!mapShell) return;
    const annualKwh = pickAnnualKwh(extracted);
    const tariff = pickTariff(extracted);
    const area = pickAreaM2(extracted);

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
            <div className="flex flex-wrap items-center gap-2">
              {!listening ? (
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={start}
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
                <ul className="space-y-1.5 text-sm">
                  {extracted.map((f, i) => (
                    <li key={i} className="flex gap-2">
                      <span aria-hidden className="text-emerald-600">
                        ✓
                      </span>
                      <span>{describeField(f, t)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t pt-3">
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
                disabled={extracted.length === 0}
                onClick={handleApply}
              >
                {t("apply")}
              </Button>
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
