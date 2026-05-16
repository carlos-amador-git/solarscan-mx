"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  type CFEReceiptExtraction,
  type ManualPeriodEntry,
  postCfeManual,
} from "@/lib/api";

type TariffCategoryStr =
  | "1"
  | "1A"
  | "1B"
  | "1C"
  | "1D"
  | "1E"
  | "1F"
  | "DAC";

const TARIFFS: TariffCategoryStr[] = ["1", "1A", "1B", "1C", "1D", "1E", "1F", "DAC"];
const N_PERIODS = 6;

const CURRENT_YEAR = new Date().getFullYear();

const _MES = [
  "ENE",
  "FEB",
  "MAR",
  "ABR",
  "MAY",
  "JUN",
  "JUL",
  "AGO",
  "SEP",
  "OCT",
  "NOV",
  "DIC",
];

function defaultPeriods(): { label: string; year: number; month_end: number; kwh: string }[] {
  // 6 bimestres a partir del bimestre actual hacia atrás
  const now = new Date();
  const out: { label: string; year: number; month_end: number; kwh: string }[] = [];
  const m = now.getMonth() + 1;
  const y = now.getFullYear();
  // bimestre actual termina en mes par; ajustamos
  let endMonth = m % 2 === 0 ? m : m - 1;
  let endYear = y;
  if (endMonth <= 0) {
    endMonth = 12;
    endYear -= 1;
  }
  for (let i = 0; i < N_PERIODS; i++) {
    out.push({
      label: `${_MES[endMonth - 1]} ${endYear}`,
      year: endYear,
      month_end: endMonth,
      kwh: "",
    });
    endMonth -= 2;
    if (endMonth <= 0) {
      endMonth += 12;
      endYear -= 1;
    }
  }
  return out;
}

export function ManualIngestForm({
  consent,
  onExtracted,
}: {
  consent: boolean;
  onExtracted: (extraction: CFEReceiptExtraction) => void;
}) {
  const [tariff, setTariff] = useState<TariffCategoryStr>("1");
  const [state, setState] = useState<string>("");
  const [municipality, setMunicipality] = useState<string>("");
  const [rows, setRows] = useState(defaultPeriods);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateKwh = (idx: number, value: string) => {
    setRows((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, kwh: value } : r)),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent) {
      setError("Acepta el Aviso de Privacidad antes de enviar.");
      return;
    }
    const periods: ManualPeriodEntry[] = rows
      .map((r) => ({
        period_label: r.label,
        year: r.year,
        month_end: r.month_end,
        kwh: r.kwh.trim() === "" ? NaN : Number(r.kwh),
      }))
      .filter((p) => !Number.isNaN(p.kwh) && p.kwh >= 0);

    if (periods.length === 0) {
      setError("Captura al menos un bimestre con kWh > 0.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const data = await postCfeManual({
        tariff_category: tariff,
        state: state || null,
        municipality: municipality || null,
        periods,
      });
      onExtracted(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <p className="text-sm text-muted-foreground">
        ¿No tienes el XML del recibo? Captura tu categoría tarifaria y los
        kWh facturados de cada bimestre (puedes dejar en blanco los que no
        recuerdes — mínimo uno).
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="tariff">Categoría tarifaria</Label>
          <select
            id="tariff"
            value={tariff}
            onChange={(e) => setTariff(e.target.value as TariffCategoryStr)}
            className="mt-1 flex h-9 w-full rounded-md border bg-background px-3 py-1 text-sm"
            required
          >
            {TARIFFS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="state">Estado (opcional)</Label>
          <Input
            id="state"
            value={state}
            onChange={(e) => setState(e.target.value)}
            placeholder="Sonora"
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor="municipality">Municipio (opcional)</Label>
          <Input
            id="municipality"
            value={municipality}
            onChange={(e) => setMunicipality(e.target.value)}
            placeholder="Hermosillo"
            className="mt-1"
          />
        </div>
      </div>

      <div>
        <Label>Consumo bimestral (kWh)</Label>
        <p className="mt-1 text-xs text-muted-foreground">
          Aceptamos hasta {N_PERIODS} bimestres ({CURRENT_YEAR} y anteriores).
          Cuantos más captures, más precisa la estimación.
        </p>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {rows.map((r, idx) => (
            <div key={r.label}>
              <Label htmlFor={`kwh-${idx}`} className="text-xs text-muted-foreground">
                {r.label}
              </Label>
              <Input
                id={`kwh-${idx}`}
                type="number"
                min="0"
                step="1"
                value={r.kwh}
                onChange={(e) => updateKwh(idx, e.target.value)}
                placeholder="kWh"
                className="mt-1 tabular-nums"
              />
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-destructive bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <Button
        type="submit"
        size="lg"
        className="w-full sm:w-auto"
        disabled={submitting || !consent}
      >
        {submitting ? "Procesando…" : "Calcular con estos datos"}
      </Button>
    </form>
  );
}
