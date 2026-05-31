"use client";

/**
 * CopyButton — botón copiar al portapapeles con confirmación visual.
 *
 * Caveat #5 (UX audit 2026-05-31, P2 Gemini): los snippets de /api no tenían
 * forma de copiarse. Tras click muestra un ícono Check verde 2s.
 */
import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function CopyButton({
  text,
  label = "Copiar",
  className = "",
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard bloqueado (permisos / contexto inseguro): no-op silencioso.
    }
  }

  return (
    <button
      type="button"
      onClick={onCopy}
      aria-label={copied ? "Copiado" : label}
      className={
        "inline-flex items-center gap-1 rounded-md border border-border/50 bg-background/80 px-2 py-1 text-[11px] font-medium text-muted-foreground backdrop-blur transition-colors hover:bg-muted " +
        className
      }
    >
      {copied ? (
        <>
          <Check className="size-3.5 text-emerald-500" aria-hidden />
          Copiado
        </>
      ) : (
        <>
          <Copy className="size-3.5" aria-hidden />
          {label}
        </>
      )}
    </button>
  );
}
