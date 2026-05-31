/**
 * BaseLayerSelector — tests (redesign home 2026-05-31).
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { BASE_LAYERS, BaseLayerSelector } from "./BaseLayerSelector";

describe("BaseLayerSelector", () => {
  it("renderiza las 4 capas base (Satélite, Calles, Oscuro, Terreno)", () => {
    render(<BaseLayerSelector active="satellite" onChange={() => {}} />);
    expect(BASE_LAYERS).toHaveLength(4);
    for (const l of BASE_LAYERS) {
      expect(screen.getByTestId(`base-layer-${l.id}`)).toBeInTheDocument();
    }
  });

  it("marca la capa activa con aria-pressed + data-active", () => {
    render(<BaseLayerSelector active="dark" onChange={() => {}} />);
    const dark = screen.getByTestId("base-layer-dark");
    expect(dark).toHaveAttribute("aria-pressed", "true");
    expect(dark).toHaveAttribute("data-active", "true");
    expect(screen.getByTestId("base-layer-satellite")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("invoca onChange con el id al hacer click", () => {
    const onChange = vi.fn();
    render(<BaseLayerSelector active="satellite" onChange={onChange} />);
    fireEvent.click(screen.getByTestId("base-layer-terrain"));
    expect(onChange).toHaveBeenCalledWith("terrain");
  });

  it("default satelital usa Esri World Imagery (ver techo)", () => {
    const sat = BASE_LAYERS.find((l) => l.id === "satellite");
    expect(sat?.url).toContain("World_Imagery");
  });
});
