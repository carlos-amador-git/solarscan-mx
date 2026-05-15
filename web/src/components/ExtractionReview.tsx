"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CFEReceiptExtraction } from "@/lib/api";

export function ExtractionReview({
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
          Reiniciar captura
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
