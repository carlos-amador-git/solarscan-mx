"use client";

import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import {
  type CFEReceiptExtraction,
  postCfeXmls,
} from "@/lib/api";

const MAX_TOTAL_BYTES = 1 * 1024 * 1024;
const MAX_XMLS = 6;
const ACCEPT = {
  "application/xml": [".xml"],
  "text/xml": [".xml"],
};

type Status = "idle" | "uploading" | "error";

export function XmlIngestForm({
  consent,
  onExtracted,
}: {
  consent: boolean;
  onExtracted: (extraction: CFEReceiptExtraction) => void;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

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
        onExtracted(data);
        setStatus("idle");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error desconocido");
        setStatus("error");
      }
    },
    [consent, onExtracted],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: ACCEPT,
    multiple: true,
    maxFiles: MAX_XMLS,
    disabled: !consent || status === "uploading",
    onDrop,
  });

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Descarga el XML de cada bimestre desde{" "}
        <a
          href="https://app.cfe.mx/Aplicaciones/CCFE/MiEspacio/Default.aspx"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium underline underline-offset-2"
        >
          app.cfe.mx → Mi Espacio → CFECONTIGO
        </a>{" "}
        (1 click por recibo). Sube hasta {MAX_XMLS} para mejor estimación anual.
      </p>
      {status !== "uploading" && (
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
    </div>
  );
}
