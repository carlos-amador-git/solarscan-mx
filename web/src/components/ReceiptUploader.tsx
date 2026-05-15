"use client";

import { useCallback, useEffect, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  type CFEReceiptExtraction,
  getAvisoPrivacidad,
  postCfeXmls,
} from "@/lib/api";

const MAX_TOTAL_BYTES = 1 * 1024 * 1024;
const MAX_XMLS = 6;
const ACCEPT = {
  "application/xml": [".xml"],
  "text/xml": [".xml"],
};

type Status = "idle" | "uploading" | "review" | "error";

export function ReceiptUploader({
  onConfirm,
}: {
  onConfirm: (extraction: CFEReceiptExtraction) => void;
}) {
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [extraction, setExtraction] = useState<CFEReceiptExtraction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [avisoText, setAvisoText] = useState<string>("");

  useEffect(() => {
    getAvisoPrivacidad()
      .then((a) => setAvisoText(a.text))
      .catch(() => setAvisoText("(no disponible)"));
  }, []);

  const onDrop = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      if (files.length > MAX_XMLS) {
        setError(`Máximo ${MAX_XMLS} XMLs por carga (recibí ${files.length}).`);
        setStatus("error");
        return;
      }
      const totalBytes = files.reduce((s, f) => s + f.size, 0);
      if (totalBytes > MAX_TOTAL_BYTES) {
        setError(
          `Tamaño total de XMLs excede ${MAX_TOTAL_BYTES / (1024 * 1024)} MB.`,
        );
        setStatus("error");
        return;
      }
      setError(null);
      setStatus("uploading");
      try {
        const data = await postCfeXmls(files, consent);
        setExtraction(data);
        setStatus("review");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error desconocido");
        setStatus("error");
      }
    },
    [consent],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: ACCEPT,
    multiple: true,
    maxFiles: MAX_XMLS,
    disabled: !consent || status === "uploading",
    onDrop,
  });

  const reset = () => {
    setStatus("idle");
    setExtraction(null);
    setError(null);
  };

  return (
    <Card className="border-none shadow-lg">
      <CardHeader>
        <CardTitle className="text-2xl font-light tracking-tight">
          Sube tus recibos CFE (XML)
        </CardTitle>
        <CardDescription>
          Descarga el XML de cada bimestre desde{" "}
          <a
            href="https://app.cfe.mx/Aplicaciones/CCFE/MiEspacio/Default.aspx"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium underline underline-offset-2"
          >
            app.cfe.mx → Mi Espacio → CFECONTIGO
          </a>{" "}
          (1 click por recibo). Sube hasta {MAX_XMLS} para mejor estimación
          anual. Los archivos se procesan en memoria, sin enviar a terceros.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <label className="flex items-start gap-3 rounded-md border bg-muted/30 p-4">
          <Checkbox
            id="consent"
            checked={consent}
            onCheckedChange={(v) => setConsent(v === true)}
          />
          <div className="space-y-1 text-sm">
            <span>
              Acepto el tratamiento de mis datos personales conforme al{" "}
              <Dialog>
                <DialogTrigger className="font-medium underline underline-offset-2">
                  Aviso de Privacidad
                </DialogTrigger>
                <DialogContent className="max-h-[80vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Aviso de Privacidad (LFPDPPP)</DialogTitle>
                  </DialogHeader>
                  <pre className="whitespace-pre-wrap font-[family-name:var(--font-mono)] text-xs text-muted-foreground">
                    {avisoText}
                  </pre>
                </DialogContent>
              </Dialog>
              .
            </span>
            <p className="text-xs text-muted-foreground">
              Procesamiento 100% local. Tus XMLs no salen del servidor del
              estimador.
            </p>
          </div>
        </label>

        {(status === "idle" || status === "error") && (
          <div
            {...getRootProps()}
            className={`flex h-44 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed text-center transition-colors ${
              isDragActive
                ? "border-emerald-500 bg-emerald-50"
                : consent
                  ? "border-muted-foreground/30 hover:border-muted-foreground/50"
                  : "border-muted-foreground/20 opacity-50"
            }`}
          >
            <input {...getInputProps()} />
            <p className="font-medium">
              {consent
                ? `Arrastra hasta ${MAX_XMLS} XMLs aquí, o haz clic para seleccionar`
                : "Acepta el Aviso de Privacidad para subir XMLs"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Sólo XML CFDI · máximo {MAX_TOTAL_BYTES / (1024 * 1024)} MB en total
            </p>
          </div>
        )}

        {status === "uploading" && (
          <div className="flex h-44 flex-col items-center justify-center rounded-lg border bg-muted/20 text-center">
            <div className="size-6 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
            <p className="mt-4 text-sm">Parseando XMLs localmente…</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Suele tardar &lt; 1 segundo.
            </p>
          </div>
        )}

        {status === "error" && error && (
          <div className="rounded-md border border-destructive bg-destructive/5 p-4 text-sm text-destructive">
            {error}
          </div>
        )}

        {status === "review" && extraction && (
          <ExtractionReview
            extraction={extraction}
            onConfirm={() => onConfirm(extraction)}
            onReset={reset}
          />
        )}
      </CardContent>
    </Card>
  );
}

function ExtractionReview({
  extraction,
  onConfirm,
  onReset,
}: {
  extraction: CFEReceiptExtraction;
  onConfirm: () => void;
  onReset: () => void;
}) {
  const tariffConf = extraction.tariff_category_confidence;
  const annualConf = extraction.estimated_annual_kwh_confidence;

  return (
    <div className="space-y-5 rounded-lg border bg-muted/20 p-5">
      <div className="grid grid-cols-2 gap-4">
        <Field
          label="Categoría tarifaria"
          value={extraction.tariff_category ?? "—"}
          confidence={tariffConf}
        />
        <Field
          label="Consumo anual estimado"
          value={
            extraction.estimated_annual_kwh != null
              ? `${extraction.estimated_annual_kwh.toFixed(0)} kWh/año`
              : "—"
          }
          confidence={annualConf}
        />
      </div>
      {extraction.address_raw && (
        <div>
          <div className="text-xs uppercase tracking-widest text-muted-foreground">
            Dirección
          </div>
          <div className="text-sm">{extraction.address_raw}</div>
        </div>
      )}
      {extraction.consumption_history.length > 0 && (
        <div>
          <div className="text-xs uppercase tracking-widest text-muted-foreground">
            Historial bimestral ({extraction.consumption_history.length} períodos)
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {extraction.consumption_history.map((p) => {
              const dirty =
                p.is_estimated === true ||
                (p.days_in_period != null && (p.days_in_period < 55 || p.days_in_period > 65));
              return (
                <div
                  key={p.period_label}
                  className={`rounded border bg-background px-2 py-1 text-xs tabular-nums ${
                    dirty ? "border-amber-300 bg-amber-50" : ""
                  }`}
                  title={
                    dirty
                      ? "Bimestre estimado o con días anómalos: filtrado del cálculo anual."
                      : undefined
                  }
                >
                  <div className="text-muted-foreground">{p.period_label}</div>
                  <div className="font-medium">{p.kwh != null ? `${p.kwh} kWh` : "—"}</div>
                  {dirty && <div className="text-[9px] text-amber-700">filtrado</div>}
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Bimestres estimados o con períodos &gt; 65 días se excluyen del
            promedio anual (CFE acumula lecturas perdidas).
          </p>
        </div>
      )}
      {extraction.missing_fields.length > 0 && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          ⚠ Campos no extraídos: {extraction.missing_fields.join(", ")}
        </div>
      )}
      <div className="flex gap-3">
        <Button onClick={onConfirm} size="lg" className="flex-1">
          Usar estos datos
        </Button>
        <Button onClick={onReset} variant="outline" size="lg">
          Subir otros
        </Button>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  confidence,
}: {
  label: string;
  value: string;
  confidence: "high" | "medium" | "low";
}) {
  const variant =
    confidence === "high" ? "default" : confidence === "medium" ? "secondary" : "outline";
  const labelText =
    confidence === "high"
      ? "alta confianza"
      : confidence === "medium"
        ? "confianza media"
        : "baja confianza ⚠";
  return (
    <div>
      <div className="text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1 font-[family-name:var(--font-mono)] text-xl font-medium">{value}</div>
      <Badge variant={variant} className="mt-1 text-[10px]">
        {labelText}
      </Badge>
    </div>
  );
}
