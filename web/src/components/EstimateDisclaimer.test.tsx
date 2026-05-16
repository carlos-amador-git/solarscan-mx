import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { I18nWrapper } from "@/test/i18n-wrapper";

import { EstimateDisclaimer } from "./EstimateDisclaimer";

describe("EstimateDisclaimer", () => {
  it("muestra el rango +13% a +33% en el header siempre visible", () => {
    render(<EstimateDisclaimer />, { wrapper: I18nWrapper });
    const header = screen.getByText(/Estimación preliminar/i);
    expect(header).toBeInTheDocument();
    expect(screen.getByText(/\+13% a \+33%/)).toBeInTheDocument();
  });

  it("arranca colapsado (aria-expanded=false)", () => {
    render(<EstimateDisclaimer />, { wrapper: I18nWrapper });
    const button = screen.getByRole("button");
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("al click expande y revela el cuerpo con CDMX/Mérida/Tijuana", async () => {
    const user = userEvent.setup();
    render(<EstimateDisclaimer />, { wrapper: I18nWrapper });
    const button = screen.getByRole("button");
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/CDMX y Mérida/i)).toBeInTheDocument();
    expect(screen.getByText(/Tijuana/i)).toBeInTheDocument();
  });

  it("re-click colapsa", async () => {
    const user = userEvent.setup();
    render(<EstimateDisclaimer />, { wrapper: I18nWrapper });
    const button = screen.getByRole("button");
    await user.click(button);
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
  });
});
