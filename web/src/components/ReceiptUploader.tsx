"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ExtractionReview } from "./ExtractionReview";
import { ManualIngestForm } from "./ManualIngestForm";
import { XmlIngestForm } from "./XmlIngestForm";
import { type CFEReceiptExtraction, getAvisoPrivacidad } from "@/lib/api";

type Tab = "xml" | "manual";

export function ReceiptUploader({
  onConfirm,
}: {
  onConfirm: (extraction: CFEReceiptExtraction) => void;
}) {
  const [tab, setTab] = useState<Tab>("xml");
  const [consent, setConsent] = useState(false);
  const [extraction, setExtraction] = useState<CFEReceiptExtraction | null>(null);
  const [avisoText, setAvisoText] = useState<string>("");

  useEffect(() => {
    getAvisoPrivacidad()
      .then((a) => setAvisoText(a.text))
      .catch(() => setAvisoText("(no disponible)"));
  }, []);

  const reset = () => setExtraction(null);

  return (
    <Card className="border-none shadow-lg">
      <CardHeader>
        <CardTitle className="text-2xl font-light tracking-tight">
          Captura tu consumo CFE
        </CardTitle>
        <CardDescription>
          Sube tus XMLs CFDI (más preciso) o captura los kWh a mano. Tus
          datos se procesan en memoria, sin enviarse a terceros.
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
              Procesamiento 100% local. Tus datos no salen del servidor del estimador.
            </p>
          </div>
        </label>

        {!extraction && (
          <>
            <div
              role="tablist"
              aria-label="Método de captura"
              className="flex gap-1 rounded-md border bg-muted/30 p-1 text-sm"
            >
              <button
                role="tab"
                aria-selected={tab === "xml"}
                type="button"
                onClick={() => setTab("xml")}
                className={`flex-1 rounded-sm px-3 py-2 transition-colors ${
                  tab === "xml"
                    ? "bg-background font-medium shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Subir XML
              </button>
              <button
                role="tab"
                aria-selected={tab === "manual"}
                type="button"
                onClick={() => setTab("manual")}
                className={`flex-1 rounded-sm px-3 py-2 transition-colors ${
                  tab === "manual"
                    ? "bg-background font-medium shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Capturar manualmente
              </button>
            </div>

            {tab === "xml" ? (
              <XmlIngestForm consent={consent} onExtracted={setExtraction} />
            ) : (
              <ManualIngestForm consent={consent} onExtracted={setExtraction} />
            )}
          </>
        )}

        {extraction && (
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
