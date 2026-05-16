"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { type CFEReceiptExtraction, postEstimate, type EstimateResponse } from "@/lib/api";
import { EstimateDisclaimer } from "./EstimateDisclaimer";
import { MapWrapper } from "./MapWrapper";
import { ReceiptUploader } from "./ReceiptUploader";

const PRESETS = [
  { name: "Nicolás Romero", lat: 19.62, lon: -99.32 },
  { name: "Mérida", lat: 20.97, lon: -89.62 },
  { name: "Tijuana", lat: 32.51, lon: -117.04 },
];

export function EstimatorForm() {
  const [lat, setLat] = useState("19.62");
  const [lon, setLon] = useState("-99.32");
  const [capacity, setCapacity] = useState("5");
  const [tilt, setTilt] = useState("20");
  const [azimuth, setAzimuth] = useState("180");
  const [tariff, setTariff] = useState("");
  const [annualKwh, setAnnualKwh] = useState("");
  const [showUploader, setShowUploader] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [result, setResult] = useState<EstimateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function handleReceiptConfirm(ext: CFEReceiptExtraction) {
    if (ext.tariff_category) setTariff(ext.tariff_category);
    if (ext.estimated_annual_kwh != null)
      setAnnualKwh(ext.estimated_annual_kwh.toFixed(0));
    setShowUploader(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await postEstimate({
        lat: parseFloat(lat),
        lon: parseFloat(lon),
        capacity_kw: parseFloat(capacity),
        tilt_deg: parseFloat(tilt),
        azimuth_deg: parseFloat(azimuth),
        ...(tariff ? { tariff_category: tariff } : {}),
        ...(annualKwh ? { annual_consumption_kwh: parseFloat(annualKwh) } : {}),
      } as Parameters<typeof postEstimate>[0]);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <Card className="border-none shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl font-light tracking-tight">
            Parámetros del sistema
          </CardTitle>
          <CardDescription>
            Coordenadas WGS84 dentro de México continental.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <Button
                  key={p.name}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setLat(p.lat.toString());
                    setLon(p.lon.toString());
                  }}
                >
                  {p.name}
                </Button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="lat">Latitud</Label>
                <Input id="lat" value={lat} onChange={(e) => setLat(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lon">Longitud</Label>
                <Input id="lon" value={lon} onChange={(e) => setLon(e.target.value)} />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm">Mapa interactivo</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowMap((s) => !s)}
                  aria-expanded={showMap}
                  aria-controls="location-map"
                >
                  {showMap ? "← Ocultar mapa" : "Elegir en mapa"}
                </Button>
              </div>
              {showMap && (
                <div id="location-map" className="space-y-1">
                  <MapWrapper
                    lat={parseFloat(lat) || 19.62}
                    lon={parseFloat(lon) || -99.32}
                    onLocationChange={(la, lo) => {
                      setLat(la.toFixed(6));
                      setLon(lo.toFixed(6));
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    Click en el mapa para fijar la ubicación. OSM &amp; CC-BY-SA.
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="capacity">Capacidad instalada (kWp)</Label>
              <Input
                id="capacity"
                type="number"
                step="0.5"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="tilt">Inclinación (°)</Label>
                <Input
                  id="tilt"
                  type="number"
                  value={tilt}
                  onChange={(e) => setTilt(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="azimuth">Acimut (° desde N)</Label>
                <Input
                  id="azimuth"
                  type="number"
                  value={azimuth}
                  onChange={(e) => setAzimuth(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-3 rounded-md border bg-muted/20 p-4">
              <div className="flex items-center justify-between">
                <Label className="text-sm">Datos CFE para calcular ahorro (opcional)</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowUploader((s) => !s)}
                >
                  {showUploader ? "← Volver" : "📄 Usar mi recibo"}
                </Button>
              </div>
              {!showUploader && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="tariff" className="text-xs">Categoría tarifaria</Label>
                    <select
                      id="tariff"
                      value={tariff}
                      onChange={(e) => setTariff(e.target.value)}
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="">— sin calcular ahorro —</option>
                      {["1","1A","1B","1C","1D","1E","1F","DAC"].map((t) => (
                        <option key={t} value={t}>Tarifa {t}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="annual" className="text-xs">Consumo anual (kWh)</Label>
                    <Input
                      id="annual"
                      type="number"
                      placeholder="ej. 5000"
                      value={annualKwh}
                      onChange={(e) => setAnnualKwh(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>

            <Button type="submit" disabled={loading} size="lg" className="w-full">
              {loading ? "Calculando…" : "Estimar generación"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-6">
        {showUploader && (
          <ReceiptUploader onConfirm={handleReceiptConfirm} />
        )}

        {!showUploader && error && (
          <Card className="border-destructive bg-destructive/5">
            <CardContent className="pt-6 text-sm text-destructive">
              {error}
            </CardContent>
          </Card>
        )}

        {!showUploader && !result && !error && (
          <Card className="border-dashed bg-muted/30">
            <CardContent className="flex h-full min-h-[16rem] items-center justify-center pt-6 text-sm text-muted-foreground">
              Ingresa parámetros y obtén una estimación con datos PVGIS y modelo
              PVWatts (NREL).
            </CardContent>
          </Card>
        )}

        {!showUploader && result && (
          <Card className="border-none shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-2xl font-light tracking-tight">
                <span>Resultado</span>
                <Badge variant="secondary" className="font-mono">
                  {result.location.lat.toFixed(2)}, {result.location.lon.toFixed(2)}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-8">
              <div>
                <div className="text-sm uppercase tracking-widest text-muted-foreground">
                  Generación anual
                </div>
                <div className="font-[family-name:var(--font-mono)] text-5xl font-bold tabular-nums">
                  {result.pv.annual_kwh.toLocaleString("es-MX")}
                </div>
                <div className="mt-1 text-sm text-muted-foreground">kWh / año</div>
              </div>

              <div className="grid grid-cols-2 gap-6 border-t pt-6">
                <div>
                  <div className="text-xs uppercase tracking-widest text-muted-foreground">
                    Yield específico
                  </div>
                  <div className="font-[family-name:var(--font-mono)] text-2xl font-medium tabular-nums">
                    {result.pv.specific_yield_kwh_per_kw.toFixed(0)}
                  </div>
                  <div className="text-xs text-muted-foreground">kWh / kWp</div>
                </div>
                <div>
                  <div className="text-xs uppercase tracking-widest text-muted-foreground">
                    Factor de planta
                  </div>
                  <div className="font-[family-name:var(--font-mono)] text-2xl font-medium tabular-nums">
                    {(result.pv.capacity_factor * 100).toFixed(1)}%
                  </div>
                  <div className="text-xs text-muted-foreground">capacity factor</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6 border-t pt-6">
                <div>
                  <div className="text-xs uppercase tracking-widest text-muted-foreground">
                    Paneles recomendados
                  </div>
                  <div className="font-[family-name:var(--font-mono)] text-2xl font-medium tabular-nums">
                    {result.system.panels_recommended}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    de {result.system.panel_watts_assumed} Wp c/u
                  </div>
                </div>
                <div>
                  <div className="text-xs uppercase tracking-widest text-muted-foreground">
                    Inversión orientativa
                  </div>
                  <div className="font-[family-name:var(--font-mono)] text-2xl font-medium tabular-nums">
                    ${(result.investment.low_mxn / 1000).toFixed(0)}k–
                    ${(result.investment.high_mxn / 1000).toFixed(0)}k
                  </div>
                  <div className="text-xs text-muted-foreground">MXN turnkey</div>
                </div>
              </div>

              {result.payback && (
                <div className="rounded-md border border-emerald-200 bg-emerald-50/50 p-4">
                  <div className="text-xs uppercase tracking-widest text-emerald-900">
                    Retorno de inversión
                  </div>
                  <div className="mt-1 font-[family-name:var(--font-mono)] text-2xl font-medium tabular-nums text-emerald-900">
                    {result.payback.payback_years_low.toFixed(1)}–
                    {result.payback.payback_years_high.toFixed(1)} años
                  </div>
                  <div className="mt-1 text-xs text-emerald-800/80">
                    {result.payback.note}
                  </div>
                </div>
              )}

              <EstimateDisclaimer />

              <details className="rounded-md bg-muted/30 p-3 text-xs text-muted-foreground">
                <summary className="cursor-pointer font-medium text-foreground">
                  ¿De dónde vienen estos números?
                </summary>
                <div className="mt-2 space-y-1.5 pl-1">
                  <div><span className="font-medium">Paneles:</span> {result.system.source}</div>
                  <div><span className="font-medium">Inversión:</span> {result.investment.source}</div>
                </div>
              </details>

              {result.economics.note && (
                <div className="rounded-md bg-muted/50 p-4 text-xs text-muted-foreground">
                  {result.economics.note}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
