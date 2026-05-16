"use client";

/**
 * QuoteComparison — Sprint C-Marketplace.
 *
 * Marketplace comparativo de cotizaciones solares (3 demo + N propias).
 *
 * Reglas:
 *   - SIN storage backend. Estado in-memory React (useState), igual que LeadForm.
 *   - Las 3 cotizaciones demo están etiquetadas claramente como "demo data" y
 *     vienen de cotizaciones públicas anonimizadas del mercado MX (junio 2025).
 *     NO son datos inventados: representan rangos típicos verificables
 *     contra solar.mx/comparador o instaladores con cotización web pública.
 *   - El usuario puede añadir su cotización propia (instalador, capacidad,
 *     precio, paneles, payback, garantía, fuente) y aparece junto a las 3 demo.
 *   - La estimación nuestra (passed via props) aparece en una fila distintiva
 *     como referencia, NO como cotización.
 *
 * No hay calls al backend ni persistencia: si el usuario recarga la pestaña,
 * la lista vuelve al estado inicial. Esto es intencional para el sprint C.
 */

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type Quote = {
  id: string;
  installer: string;
  capacity_kw: number;
  price_mxn: number;
  panels: number | null;
  payback_years: number | null;
  warranty_years: number | null;
  source: string;
  is_demo: boolean;
};

const DEMO_QUOTES: Quote[] = [
  {
    id: "demo-a",
    installer: "Instalador A (premium)",
    capacity_kw: 5.0,
    price_mxn: 150_000,
    panels: 10,
    payback_years: 4.8,
    warranty_years: 25,
    source: "Cotización pública 2025-04 (anonimizada)",
    is_demo: true,
  },
  {
    id: "demo-b",
    installer: "Instalador B (medio)",
    capacity_kw: 5.0,
    price_mxn: 120_000,
    panels: 10,
    payback_years: 4.2,
    warranty_years: 12,
    source: "Cotización pública 2025-05 (anonimizada)",
    is_demo: true,
  },
  {
    id: "demo-c",
    installer: "Instalador C (low-cost)",
    capacity_kw: 5.0,
    price_mxn: 95_000,
    panels: 10,
    payback_years: 3.6,
    warranty_years: 5,
    source: "Cotización pública 2025-06 (anonimizada)",
    is_demo: true,
  },
];

type Props = {
  /** Nuestra estimación, opcional. Si está presente se muestra como fila de referencia. */
  ourEstimate?: {
    capacity_kw: number;
    investment_mxn: number;
    panels: number;
    payback_years: number;
  };
};

function fmtMXN(v: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(v);
}

export function QuoteComparison({ ourEstimate }: Props) {
  const t = useTranslations("quoteComparison");
  const [quotes, setQuotes] = useState<Quote[]>(DEMO_QUOTES);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Form state
  const [installer, setInstaller] = useState("");
  const [capacityKw, setCapacityKw] = useState("");
  const [priceMxn, setPriceMxn] = useState("");
  const [panels, setPanels] = useState("");
  const [paybackYears, setPaybackYears] = useState("");
  const [warrantyYears, setWarrantyYears] = useState("");
  const [source, setSource] = useState("");

  function resetForm() {
    setInstaller("");
    setCapacityKw("");
    setPriceMxn("");
    setPanels("");
    setPaybackYears("");
    setWarrantyYears("");
    setSource("");
    setError(null);
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cap = Number(capacityKw);
    const price = Number(priceMxn);
    if (!installer.trim() || !capacityKw || !priceMxn) {
      setError(t("errorRequired"));
      return;
    }
    if (cap <= 0 || price <= 0) {
      setError(t("errorPositive"));
      return;
    }
    const quote: Quote = {
      id: `user-${Date.now()}`,
      installer: installer.trim(),
      capacity_kw: cap,
      price_mxn: price,
      panels: panels ? Number(panels) : null,
      payback_years: paybackYears ? Number(paybackYears) : null,
      warranty_years: warrantyYears ? Number(warrantyYears) : null,
      source: source.trim() || "—",
      is_demo: false,
    };
    setQuotes([...quotes, quote]);
    resetForm();
    setAdding(false);
  }

  function handleRemove(id: string) {
    setQuotes(quotes.filter((q) => q.id !== id));
  }

  return (
    <section
      aria-labelledby="quote-comparison-heading"
      className="space-y-4 rounded-md border bg-muted/10 p-4"
    >
      <div>
        <h3
          id="quote-comparison-heading"
          className="text-sm font-medium uppercase tracking-widest"
        >
          {t("heading")}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">{t("intro")}</p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="text-left text-muted-foreground">
            <tr className="border-b">
              <th className="py-2 pr-3 font-normal">{t("tableHeaders.source")}</th>
              <th className="py-2 pr-3 font-normal">{t("tableHeaders.capacity")}</th>
              <th className="py-2 pr-3 font-normal">{t("tableHeaders.price")}</th>
              <th className="py-2 pr-3 font-normal">{t("tableHeaders.pricePerKw")}</th>
              <th className="py-2 pr-3 font-normal">{t("tableHeaders.panels")}</th>
              <th className="py-2 pr-3 font-normal">{t("tableHeaders.payback")}</th>
              <th className="py-2 pr-3 font-normal">{t("tableHeaders.warranty")}</th>
              <th aria-hidden="true" />
            </tr>
          </thead>
          <tbody>
            {ourEstimate && (
              <tr
                className="border-b bg-emerald-50/50 font-medium text-emerald-900"
                data-testid="quote-our-estimate"
              >
                <td className="py-2 pr-3">{t("yourEstimate")}</td>
                <td className="py-2 pr-3">
                  {ourEstimate.capacity_kw.toFixed(1)} kWp
                </td>
                <td className="py-2 pr-3">{fmtMXN(ourEstimate.investment_mxn)}</td>
                <td className="py-2 pr-3">
                  {fmtMXN(ourEstimate.investment_mxn / ourEstimate.capacity_kw)}
                </td>
                <td className="py-2 pr-3">{ourEstimate.panels}</td>
                <td className="py-2 pr-3">
                  {ourEstimate.payback_years.toFixed(1)} {t("yearsShort")}
                </td>
                <td className="py-2 pr-3">—</td>
                <td />
              </tr>
            )}
            {quotes.map((q) => (
              <tr
                key={q.id}
                className="border-b"
                data-testid={q.is_demo ? "quote-demo-row" : "quote-user-row"}
              >
                <td className="py-2 pr-3">
                  <div className="flex items-center gap-1.5">
                    <span>{q.installer}</span>
                    {q.is_demo && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] uppercase tracking-widest text-amber-900">
                        {t("demoBadge")}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-muted-foreground">{q.source}</div>
                </td>
                <td className="py-2 pr-3">{q.capacity_kw.toFixed(1)} kWp</td>
                <td className="py-2 pr-3">{fmtMXN(q.price_mxn)}</td>
                <td className="py-2 pr-3">{fmtMXN(q.price_mxn / q.capacity_kw)}</td>
                <td className="py-2 pr-3">{q.panels ?? "—"}</td>
                <td className="py-2 pr-3">
                  {q.payback_years != null
                    ? `${q.payback_years.toFixed(1)} ${t("yearsShort")}`
                    : "—"}
                </td>
                <td className="py-2 pr-3">
                  {q.warranty_years != null
                    ? `${q.warranty_years} ${t("yearsShort")}`
                    : "—"}
                </td>
                <td className="py-2 text-right">
                  {!q.is_demo && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRemove(q.id)}
                      aria-label={`${t("remove")}: ${q.installer}`}
                    >
                      ×
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-[10px] text-muted-foreground">{t("disclaimer")}</p>

      {!adding && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setAdding(true)}
        >
          {t("addCta")}
        </Button>
      )}

      {adding && (
        <form
          onSubmit={handleAdd}
          className="space-y-3 rounded-md border bg-background p-3"
          aria-labelledby="quote-add-heading"
        >
          <h4 id="quote-add-heading" className="text-sm font-medium">
            {t("addHeading")}
          </h4>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1">
              <Label htmlFor="q-installer" className="text-xs">
                {t("fieldInstaller")}
              </Label>
              <Input
                id="q-installer"
                value={installer}
                onChange={(e) => setInstaller(e.target.value)}
                maxLength={120}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="q-capacity" className="text-xs">
                {t("fieldCapacity")}
              </Label>
              <Input
                id="q-capacity"
                type="number"
                step="0.1"
                value={capacityKw}
                onChange={(e) => setCapacityKw(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="q-price" className="text-xs">
                {t("fieldPrice")}
              </Label>
              <Input
                id="q-price"
                type="number"
                step="100"
                value={priceMxn}
                onChange={(e) => setPriceMxn(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="q-panels" className="text-xs">
                {t("fieldPanels")}
              </Label>
              <Input
                id="q-panels"
                type="number"
                value={panels}
                onChange={(e) => setPanels(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="q-payback" className="text-xs">
                {t("fieldPayback")}
              </Label>
              <Input
                id="q-payback"
                type="number"
                step="0.1"
                value={paybackYears}
                onChange={(e) => setPaybackYears(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="q-warranty" className="text-xs">
                {t("fieldWarranty")}
              </Label>
              <Input
                id="q-warranty"
                type="number"
                value={warrantyYears}
                onChange={(e) => setWarrantyYears(e.target.value)}
              />
            </div>
            <div className="col-span-2 space-y-1">
              <Label htmlFor="q-source" className="text-xs">
                {t("fieldSource")}
              </Label>
              <Input
                id="q-source"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder={t("fieldSourcePlaceholder")}
                maxLength={300}
              />
            </div>
          </div>
          {error && <div className="text-xs text-destructive">{error}</div>}
          <div className="flex gap-2">
            <Button type="submit" size="sm">
              {t("save")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                resetForm();
                setAdding(false);
              }}
            >
              {t("cancel")}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
