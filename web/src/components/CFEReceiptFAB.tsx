"use client";

/**
 * CFEReceiptFAB — Sprint I6.
 *
 * Floating Action Button bottom-right del mapa que abre el flujo de
 * upload del recibo CFE en un Dialog modal. Reemplaza la idea
 * agrorentable-style del "mode selector inicial" (Gemini cross-audit:
 * "destruye el wow factor del Map-First; estás forzando una decisión
 * cognitiva antes de dar valor").
 *
 * Diseño:
 *   - FAB bottom-right (no choca con escala Leaflet bottom-left ni con
 *     DrawingToggle/Compass top-right).
 *   - Dialog modal centered con ReceiptUploader.
 *   - Al confirmar: pushea la extracción a MapShellContext;
 *     EstimatorForm subscribe via useEffect y aplica.
 *
 * Dynamic ssr:false vía MapFirstShell (igual que otros widgets que
 * leen del contexto que solo se hidrata en cliente).
 */
import { Receipt } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ReceiptUploader } from "@/components/ReceiptUploader";
import type { CFEReceiptExtraction } from "@/lib/api";

import { useOptionalMapShell } from "./MapShellContext";

export function CFEReceiptFAB() {
  const mapShell = useOptionalMapShell();
  const [open, setOpen] = useState(false);

  if (!mapShell) return null;

  return (
    <>
      <Button
        type="button"
        onClick={() => setOpen(true)}
        size="lg"
        className="pointer-events-auto h-12 gap-2 rounded-full px-4 shadow-xl"
        aria-label="Subir recibo CFE"
      >
        <Receipt className="size-5" aria-hidden="true" />
        <span className="text-sm font-medium">Sube tu recibo CFE</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Calcula tu ahorro real con tu recibo CFE</DialogTitle>
            <DialogDescription>
              Sube el XML del CFDI o captura los kWh manualmente. Detectamos
              automáticamente tu tarifa y consumo.
            </DialogDescription>
          </DialogHeader>
          <ReceiptUploader
            onConfirm={(ext: CFEReceiptExtraction) => {
              mapShell.setPendingReceiptExtraction(ext);
              setOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
