"use client";

/**
 * MisCalculosPage — Sprint K1 cliente.
 *
 * Lista de cálculos guardados en localStorage. Cada card muestra:
 *  - Nombre (editable)
 *  - kWp, kWh/año, payback, fecha
 *  - Checkbox para selección (2 o 3 -> /comparar)
 *  - Botones Abrir, Renombrar, Eliminar
 *
 * Decisión: pillar de comparación es 2-3 cálculos (limit). Si seleccionas 4+
 * desactivamos los siguientes para forzar la elección consciente. Patrón
 * mental: agrorentable hace lo mismo en su lista de quotes.
 */
import { Calculator, Download, Eye, Pencil, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  clearAll,
  deleteCalculation,
  exportAll,
  listCalculations,
  renameCalculation,
  RETENTION_DAYS_SAVED,
  type SavedCalculation,
} from "@/lib/persistence";

const MAX_COMPARE = 3;
const MIN_COMPARE = 2;

export function MisCalculosPage() {
  const t = useTranslations("misCalculos");
  const locale = useLocale();
  const router = useRouter();
  const dateFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-MX", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    [locale],
  );

  const [calcs, setCalcs] = useState<SavedCalculation[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [mounted, setMounted] = useState(false);

  // M2 (P1.2) — state para los 3 Dialogs shadcn que reemplazan window.prompt/confirm.
  const [renameTarget, setRenameTarget] = useState<SavedCalculation | null>(
    null,
  );
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<SavedCalculation | null>(
    null,
  );
  const [clearAllOpen, setClearAllOpen] = useState(false);

  const reload = useCallback(() => {
    setCalcs(listCalculations());
  }, []);

  useEffect(() => {
    setMounted(true);
    reload();
  }, [reload]);

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < MAX_COMPARE) next.add(id);
      return next;
    });
  };

  // M2 (P1.2) — abrir el Dialog de renombrar con el nombre actual pre-llenado.
  const openRename = (calc: SavedCalculation) => {
    setRenameTarget(calc);
    setRenameValue(calc.name);
  };

  const confirmRename = () => {
    if (!renameTarget) return;
    const newName = renameValue.trim();
    if (newName && newName !== renameTarget.name) {
      renameCalculation(renameTarget.id, newName);
      reload();
    }
    setRenameTarget(null);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteCalculation(deleteTarget.id);
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(deleteTarget.id);
      return next;
    });
    setDeleteTarget(null);
    reload();
  };

  const openCompare = () => {
    if (selected.size < MIN_COMPARE) return;
    const ids = Array.from(selected).join(",");
    router.push(`/comparar?ids=${encodeURIComponent(ids)}`);
  };

  // L2.5-B P0.2 — LFPDPPP: derecho de portabilidad.
  const onExportAll = useCallback(() => {
    const json = exportAll();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `solarscan-mis-datos-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  // L2.5-B P0.2 — LFPDPPP: derecho de cancelación. M2: ahora vía Dialog.
  const confirmClearAll = () => {
    clearAll();
    setSelected(new Set());
    setClearAllOpen(false);
    reload();
  };

  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto max-w-5xl px-6 py-16 lg:py-24">
        <SiteNav current="mis-calculos" />

        <header className="mt-6 mb-10">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border bg-emerald-50 px-3 py-1 font-[family-name:var(--font-mono)] text-xs uppercase tracking-widest text-emerald-900">
            <Calculator aria-hidden className="size-3.5" />
            {t("storageNote")}
          </div>
          <h1 className="text-4xl font-light tracking-tight lg:text-5xl">
            {t("pageTitle")}
          </h1>
          <p className="mt-4 max-w-2xl text-base text-muted-foreground">
            {t("pageDescription")}
          </p>
        </header>

        {/* L2.5-B P0.2: banner LFPDPPP — retention + derechos */}
        {mounted && (
          <section
            aria-labelledby="privacy-banner-title"
            className="mb-10 rounded-lg border border-amber-200 bg-amber-50/60 p-4 text-sm"
          >
            <h2
              id="privacy-banner-title"
              className="mb-1 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-widest text-amber-900"
            >
              {t("privacy.title")}
            </h2>
            <p className="text-amber-900/90">
              {t("privacy.retention", { days: RETENTION_DAYS_SAVED })}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onExportAll}
                disabled={calcs.length === 0}
              >
                <Download className="size-3.5" aria-hidden />
                {t("privacy.exportCta")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                onClick={() => setClearAllOpen(true)}
                disabled={calcs.length === 0}
              >
                <Trash2 className="size-3.5" aria-hidden />
                {t("privacy.clearAllCta")}
              </Button>
            </div>
          </section>
        )}

        {mounted && calcs.length === 0 ? (
          <Card className="border-dashed bg-muted/30">
            <CardContent className="flex min-h-[20rem] flex-col items-center justify-center gap-4 pt-6 text-center text-sm text-muted-foreground">
              <p>{t("empty")}</p>
              <Button
                render={<Link href="/" prefetch={false} />}
                nativeButton={false}
              >
                {t("emptyCta")}
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {mounted && calcs.length > 0 ? (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/30 px-4 py-3 text-sm">
              <span className="text-muted-foreground">{t("compareHint")}</span>
              <Button
                type="button"
                size="sm"
                disabled={selected.size < MIN_COMPARE}
                onClick={openCompare}
              >
                {t("compareCta", { count: selected.size })}
              </Button>
            </div>

            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {calcs.map((calc, i) => {
                const isSelected = selected.has(calc.id);
                const disabledSelect =
                  !isSelected && selected.size >= MAX_COMPARE;
                const annualKwh = calc.output?.pv.annual_kwh ?? null;
                const paybackHigh =
                  calc.output?.payback?.payback_years_high ?? null;
                const created = dateFmt.format(new Date(calc.createdAt));
                return (
                  <li
                    key={calc.id}
                    className="animate-in fade-in slide-in-from-bottom-2 duration-300"
                    style={{
                      animationDelay: `${Math.min(i, 12) * 40}ms`,
                      animationFillMode: "backwards",
                    }}
                  >
                    <Card
                      className={
                        "h-full transition-all duration-200 " +
                        (isSelected
                          ? "border-amber-400 shadow-md ring-2 ring-amber-200"
                          : "border hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg focus-within:ring-2 focus-within:ring-primary/40")
                      }
                    >
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-2">
                          <CardTitle className="text-base font-medium leading-snug">
                            {calc.name}
                          </CardTitle>
                          <Checkbox
                            checked={isSelected}
                            disabled={disabledSelect}
                            onCheckedChange={() => toggleSelect(calc.id)}
                            aria-label={t("selectAria", { name: calc.name })}
                          />
                        </div>
                        <CardDescription className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-widest">
                          {t("createdAt", { date: created })}
                        </CardDescription>
                      </CardHeader>

                      <CardContent className="space-y-3">
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="rounded-md bg-muted/40 px-3 py-2">
                            <div className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-widest text-muted-foreground">
                              {t("kwpLabel", {
                                value: calc.input.capacity_kw.toFixed(1),
                              })}
                            </div>
                            <div className="mt-1 font-[family-name:var(--font-mono)] text-sm tabular-nums">
                              {annualKwh != null
                                ? t("annualKwh", {
                                    value: Math.round(annualKwh).toLocaleString(
                                      locale === "en" ? "en-US" : "es-MX",
                                    ),
                                  })
                                : "—"}
                            </div>
                          </div>
                          <div className="rounded-md bg-muted/40 px-3 py-2">
                            <div className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-widest text-muted-foreground">
                              CFE
                            </div>
                            <div className="mt-1 font-[family-name:var(--font-mono)] text-sm tabular-nums">
                              {paybackHigh != null
                                ? t("paybackYears", {
                                    value: paybackHigh.toFixed(1),
                                  })
                                : t("noPayback")}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 border-t pt-3">
                          <Button
                            size="sm"
                            variant="default"
                            className="flex-1"
                            render={
                              <Link
                                href={`/?restore=${encodeURIComponent(calc.id)}`}
                                prefetch={false}
                              />
                            }
                          >
                            <Eye className="size-3.5" aria-hidden />
                            {t("open")}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => openRename(calc)}
                            aria-label={t("rename")}
                          >
                            <Pencil className="size-3.5" aria-hidden />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleteTarget(calc)}
                            aria-label={t("delete")}
                          >
                            <Trash2 className="size-3.5" aria-hidden />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}

        <SiteFooter />
      </div>

      {/* M2 (P1.2) — Dialog Renombrar */}
      <Dialog
        open={renameTarget !== null}
        onOpenChange={(o) => {
          if (!o) setRenameTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("renameDialog.title")}</DialogTitle>
            <DialogDescription>
              {t("renameDialog.description")}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 py-2">
            <Label htmlFor="rename-input" className="text-xs">
              {t("renameDialog.label")}
            </Label>
            <Input
              id="rename-input"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              autoFocus
              maxLength={80}
              onKeyDown={(e) => {
                if (e.key === "Enter") confirmRename();
              }}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setRenameTarget(null)}
            >
              {t("renameDialog.cancel")}
            </Button>
            <Button
              type="button"
              onClick={confirmRename}
              disabled={!renameValue.trim()}
            >
              {t("renameDialog.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* M2 (P1.2) — Dialog Eliminar cálculo */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(o) => {
          if (!o) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t("deleteDialog.title", { name: deleteTarget?.name ?? "" })}
            </DialogTitle>
            <DialogDescription>
              {t("deleteDialog.description")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setDeleteTarget(null)}
            >
              {t("deleteDialog.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmDelete}
            >
              <Trash2 className="size-3.5" aria-hidden />
              {t("deleteDialog.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* M2 (P1.2) — Dialog "Borrar todo" (LFPDPPP cancelación) */}
      <Dialog open={clearAllOpen} onOpenChange={setClearAllOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("clearAllDialog.title")}</DialogTitle>
            <DialogDescription>
              {t("clearAllDialog.description")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setClearAllOpen(false)}
            >
              {t("clearAllDialog.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmClearAll}
            >
              <Trash2 className="size-3.5" aria-hidden />
              {t("clearAllDialog.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
