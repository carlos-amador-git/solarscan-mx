import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { I18nWrapper } from "@/test/i18n-wrapper";

import { InputColumn, type ExpertInputsState } from "./InputColumn";

const DEFAULT_INPUTS: ExpertInputsState = {
  lat: "19.62",
  lon: "-99.32",
  capacity_kw: "5.0",
  tilt_deg: "20",
  azimuth_deg: "180",
  soiling_percent: "2.0",
  shading_uniform_percent: "3.0",
  mismatch_percent: "2.0",
  wiring_dc_percent: "2.0",
  connections_percent: "0.5",
  lid_percent: "1.5",
  nameplate_percent: "1.0",
  availability_percent: "3.0",
  dc_ac_ratio: "1.2",
  inverter_efficiency_percent: "96",
  albedo: "0.2",
  degradation_percent_per_year: "0.5",
  gamma_pdc: "-0.004",
  transposition_model: "haydavies",
  iam_model: "physical",
  spectral_model: "none",
  cell_temp_model: "sapm_close",
  shading_mode: "flat",
  sigma_resource_percent: "4",
  sigma_transposition_percent: "3",
  sigma_soiling_percent: "2",
  sigma_degradation_percent: "1",
};

describe("InputColumn", () => {
  it("renderiza los 5 grupos colapsables", () => {
    render(<InputColumn inputs={DEFAULT_INPUTS} onChange={() => {}} />, {
      wrapper: I18nWrapper,
    });
    expect(screen.getByTestId("group-case")).toBeInTheDocument();
    expect(screen.getByTestId("group-system")).toBeInTheDocument();
    expect(screen.getByTestId("group-losses")).toBeInTheDocument();
    expect(screen.getByTestId("group-advanced")).toBeInTheDocument();
    expect(screen.getByTestId("group-defaults")).toBeInTheDocument();
  });

  it("muestra los 3 presets MX-3 (CDMX, Mérida, Tijuana)", () => {
    render(<InputColumn inputs={DEFAULT_INPUTS} onChange={() => {}} />, {
      wrapper: I18nWrapper,
    });
    expect(screen.getByRole("button", { name: "CDMX" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mérida" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tijuana" })).toBeInTheDocument();
  });

  it("click en preset Tijuana cambia lat/lon", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<InputColumn inputs={DEFAULT_INPUTS} onChange={onChange} />, {
      wrapper: I18nWrapper,
    });
    await user.click(screen.getByRole("button", { name: "Tijuana" }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ lat: "32.51", lon: "-117.04" }),
    );
  });

  it("edita el campo soiling y dispara onChange con el nuevo valor", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<InputColumn inputs={DEFAULT_INPUTS} onChange={onChange} />, {
      wrapper: I18nWrapper,
    });
    const soilingInput = screen.getByLabelText(/^Soiling \(%\)$/i);
    // Como el componente es controlado y el wrapper no propaga el cambio,
    // typing "5" sobre "2.0" genera "2.05" — verificamos sólo que onChange
    // se disparó con la key correcta y un value distinto al original.
    await user.type(soilingInput, "5");
    expect(onChange).toHaveBeenCalled();
    const lastCall = onChange.mock.calls[onChange.mock.calls.length - 1][0];
    expect(lastCall.soiling_percent).not.toBe(DEFAULT_INPUTS.soiling_percent);
    expect("soiling_percent" in lastCall).toBe(true);
  });

  it("select de transposition_model incluye perez", () => {
    render(<InputColumn inputs={DEFAULT_INPUTS} onChange={() => {}} />, {
      wrapper: I18nWrapper,
    });
    const select = screen.getByLabelText(/Modelo transposición/i) as HTMLSelectElement;
    const options = Array.from(select.options).map((o) => o.value);
    expect(options).toContain("perez");
    expect(options).toContain("isotropic");
    expect(options).toContain("haydavies");
  });

  it("select de cell_temp_model incluye los 5 modelos", () => {
    render(<InputColumn inputs={DEFAULT_INPUTS} onChange={() => {}} />, {
      wrapper: I18nWrapper,
    });
    const select = screen.getByLabelText(/Cell temperature/i) as HTMLSelectElement;
    const options = Array.from(select.options).map((o) => o.value);
    expect(options).toEqual([
      "sapm_close",
      "sapm_open",
      "sapm_insulated",
      "faiman",
      "pvsyst",
    ]);
  });
});
