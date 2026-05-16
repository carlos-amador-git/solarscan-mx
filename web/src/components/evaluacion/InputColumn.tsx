"use client";

/**
 * InputColumn — 5 grupos colapsables con todos los inputs del wizard.
 *
 * Usa <details> nativos para a11y (toggle expand sin JS).
 * Cero deps externas más allá de los primitives de shadcn (Input/Label).
 */

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type ExpertInputsState = {
  lat: string;
  lon: string;
  capacity_kw: string;
  tilt_deg: string;
  azimuth_deg: string;
  soiling_percent: string;
  shading_uniform_percent: string;
  mismatch_percent: string;
  wiring_dc_percent: string;
  connections_percent: string;
  lid_percent: string;
  nameplate_percent: string;
  availability_percent: string;
  dc_ac_ratio: string;
  inverter_efficiency_percent: string;
  albedo: string;
  degradation_percent_per_year: string;
  gamma_pdc: string;
  transposition_model: string;
  iam_model: string;
  spectral_model: string;
  cell_temp_model: string;
  shading_mode: string;
  sigma_resource_percent: string;
  sigma_transposition_percent: string;
  sigma_soiling_percent: string;
  sigma_degradation_percent: string;
};

const PRESETS = [
  { name: "presetCDMX", lat: "19.43", lon: "-99.13" },
  { name: "presetMerida", lat: "20.97", lon: "-89.62" },
  { name: "presetTijuana", lat: "32.51", lon: "-117.04" },
] as const;

type Props = {
  inputs: ExpertInputsState;
  onChange: (next: ExpertInputsState) => void;
};

function FieldRow({
  id,
  label,
  value,
  onChange,
  type = "text",
  step,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  step?: string;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <Input
        id={id}
        type={type}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function SelectRow({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  );
}

export function InputColumn({ inputs, onChange }: Props) {
  const t = useTranslations("evaluacion.inputs");
  const set = <K extends keyof ExpertInputsState>(k: K, v: string) =>
    onChange({ ...inputs, [k]: v });

  return (
    <div className="space-y-2">
      {/* Caso */}
      <details
        open
        className="rounded-md border bg-card"
        data-testid="group-case"
      >
        <summary className="cursor-pointer px-3 py-2 text-sm font-medium select-none">
          {t("groupCase")}
        </summary>
        <div className="space-y-3 border-t p-3">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <Button
                key={p.name}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onChange({ ...inputs, lat: p.lat, lon: p.lon })}
              >
                {t(p.name)}
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FieldRow
              id="ev-lat"
              label={t("lat")}
              value={inputs.lat}
              onChange={(v) => set("lat", v)}
            />
            <FieldRow
              id="ev-lon"
              label={t("lon")}
              value={inputs.lon}
              onChange={(v) => set("lon", v)}
            />
          </div>
        </div>
      </details>

      {/* Sistema */}
      <details
        open
        className="rounded-md border bg-card"
        data-testid="group-system"
      >
        <summary className="cursor-pointer px-3 py-2 text-sm font-medium select-none">
          {t("groupSystem")}
        </summary>
        <div className="grid grid-cols-2 gap-3 border-t p-3">
          <FieldRow
            id="ev-capacity"
            label={t("capacity")}
            value={inputs.capacity_kw}
            type="number"
            step="0.1"
            onChange={(v) => set("capacity_kw", v)}
          />
          <FieldRow
            id="ev-tilt"
            label={t("tilt")}
            value={inputs.tilt_deg}
            type="number"
            onChange={(v) => set("tilt_deg", v)}
          />
          <FieldRow
            id="ev-azimuth"
            label={t("azimuth")}
            value={inputs.azimuth_deg}
            type="number"
            onChange={(v) => set("azimuth_deg", v)}
          />
        </div>
      </details>

      {/* Pérdidas (breakdown obligatorio según cross-audit Gemini) */}
      <details className="rounded-md border bg-card" data-testid="group-losses">
        <summary className="cursor-pointer px-3 py-2 text-sm font-medium select-none">
          {t("groupLosses")}
        </summary>
        <div className="grid grid-cols-2 gap-3 border-t p-3">
          <FieldRow id="ev-soiling" label={t("soiling")} value={inputs.soiling_percent} type="number" step="0.1" onChange={(v) => set("soiling_percent", v)} />
          <FieldRow id="ev-shading" label={t("shadingUniform")} value={inputs.shading_uniform_percent} type="number" step="0.1" onChange={(v) => set("shading_uniform_percent", v)} />
          <FieldRow id="ev-mismatch" label={t("mismatch")} value={inputs.mismatch_percent} type="number" step="0.1" onChange={(v) => set("mismatch_percent", v)} />
          <FieldRow id="ev-wiring" label={t("wiringDc")} value={inputs.wiring_dc_percent} type="number" step="0.1" onChange={(v) => set("wiring_dc_percent", v)} />
          <FieldRow id="ev-connections" label={t("connections")} value={inputs.connections_percent} type="number" step="0.1" onChange={(v) => set("connections_percent", v)} />
          <FieldRow id="ev-lid" label={t("lid")} value={inputs.lid_percent} type="number" step="0.1" onChange={(v) => set("lid_percent", v)} />
          <FieldRow id="ev-nameplate" label={t("nameplate")} value={inputs.nameplate_percent} type="number" step="0.1" onChange={(v) => set("nameplate_percent", v)} />
          <FieldRow id="ev-availability" label={t("availability")} value={inputs.availability_percent} type="number" step="0.1" onChange={(v) => set("availability_percent", v)} />
        </div>
      </details>

      {/* Avanzado */}
      <details className="rounded-md border bg-card" data-testid="group-advanced">
        <summary className="cursor-pointer px-3 py-2 text-sm font-medium select-none">
          {t("groupAdvanced")}
        </summary>
        <div className="space-y-3 border-t p-3">
          <div className="grid grid-cols-2 gap-3">
            <SelectRow
              id="ev-transposition"
              label={t("transpositionModel")}
              value={inputs.transposition_model}
              options={["isotropic", "haydavies", "reindl", "king", "perez"]}
              onChange={(v) => set("transposition_model", v)}
            />
            <SelectRow
              id="ev-iam"
              label={t("iamModel")}
              value={inputs.iam_model}
              options={["ashrae", "physical", "sapm", "martin_ruiz"]}
              onChange={(v) => set("iam_model", v)}
            />
            <SelectRow
              id="ev-spectral"
              label={t("spectralModel")}
              value={inputs.spectral_model}
              options={["none", "first_solar_2015"]}
              onChange={(v) => set("spectral_model", v)}
            />
            <SelectRow
              id="ev-celltemp"
              label={t("cellTempModel")}
              value={inputs.cell_temp_model}
              options={["sapm_close", "sapm_open", "sapm_insulated", "faiman", "pvsyst"]}
              onChange={(v) => set("cell_temp_model", v)}
            />
            <SelectRow
              id="ev-shading"
              label={t("shadingMode")}
              value={inputs.shading_mode}
              options={["flat", "pvgis_horizon"]}
              onChange={(v) => set("shading_mode", v)}
            />
            <FieldRow id="ev-albedo" label={t("albedo")} value={inputs.albedo} type="number" step="0.05" onChange={(v) => set("albedo", v)} />
            <FieldRow id="ev-dcac" label={t("dcAcRatio")} value={inputs.dc_ac_ratio} type="number" step="0.05" onChange={(v) => set("dc_ac_ratio", v)} />
            <FieldRow id="ev-inveff" label={t("inverterEfficiency")} value={inputs.inverter_efficiency_percent} type="number" step="0.5" onChange={(v) => set("inverter_efficiency_percent", v)} />
            <FieldRow id="ev-degradation" label={t("degradation")} value={inputs.degradation_percent_per_year} type="number" step="0.1" onChange={(v) => set("degradation_percent_per_year", v)} />
            <FieldRow id="ev-gamma" label={t("gammaPdc")} value={inputs.gamma_pdc} type="number" step="0.0005" onChange={(v) => set("gamma_pdc", v)} />
          </div>
        </div>
      </details>

      {/* Uncertainty sigmas */}
      <details className="rounded-md border bg-card" data-testid="group-defaults">
        <summary className="cursor-pointer px-3 py-2 text-sm font-medium select-none">
          {t("groupDefaultsSources")}
        </summary>
        <div className="grid grid-cols-2 gap-3 border-t p-3">
          <FieldRow id="ev-sig-resource" label={t("sigmaResource")} value={inputs.sigma_resource_percent} type="number" step="0.5" onChange={(v) => set("sigma_resource_percent", v)} />
          <FieldRow id="ev-sig-transposition" label={t("sigmaTransposition")} value={inputs.sigma_transposition_percent} type="number" step="0.5" onChange={(v) => set("sigma_transposition_percent", v)} />
          <FieldRow id="ev-sig-soiling" label={t("sigmaSoiling")} value={inputs.sigma_soiling_percent} type="number" step="0.5" onChange={(v) => set("sigma_soiling_percent", v)} />
          <FieldRow id="ev-sig-degradation" label={t("sigmaDegradation")} value={inputs.sigma_degradation_percent} type="number" step="0.5" onChange={(v) => set("sigma_degradation_percent", v)} />
        </div>
      </details>
    </div>
  );
}
