import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { EstimateDisclaimer } from "./EstimateDisclaimer";

describe("EstimateDisclaimer", () => {
  it("muestra el rango +13% a +33% en el header siempre visible", () => {
    render(<EstimateDisclaimer />);
    const header = screen.getByText(/Estimación preliminar/i);
    expect(header).toBeInTheDocument();
    expect(screen.getByText(/\+13% a \+33%/)).toBeInTheDocument();
  });

  it("arranca colapsado (aria-expanded=false)", () => {
    render(<EstimateDisclaimer />);
    const button = screen.getByRole("button");
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("al click expande y revela el cuerpo con CDMX/Mérida/Tijuana", async () => {
    const user = userEvent.setup();
    render(<EstimateDisclaimer />);
    const button = screen.getByRole("button");
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/CDMX y Mérida/i)).toBeInTheDocument();
    expect(screen.getByText(/Tijuana/i)).toBeInTheDocument();
  });

  it("re-click colapsa", async () => {
    const user = userEvent.setup();
    render(<EstimateDisclaimer />);
    const button = screen.getByRole("button");
    await user.click(button);
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
  });
});
