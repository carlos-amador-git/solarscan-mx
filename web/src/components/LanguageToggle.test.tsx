import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { I18nWrapper } from "@/test/i18n-wrapper";

import { LanguageToggle } from "./LanguageToggle";

// Mock window.location.reload — JSDOM no implementa el SOP/navigation real.
const originalLocation = window.location;

afterEach(() => {
  // Restaurar cookie default
  document.cookie = "NEXT_LOCALE=; max-age=0; path=/";
  Object.defineProperty(window, "location", {
    configurable: true,
    value: originalLocation,
  });
});

describe("LanguageToggle", () => {
  it("ES está aria-pressed cuando el locale es es", () => {
    render(<LanguageToggle />, { wrapper: I18nWrapper });
    expect(screen.getByRole("button", { name: "ES" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "EN" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("click en EN setea cookie NEXT_LOCALE=en y recarga", async () => {
    const reload = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, reload },
    });
    const user = userEvent.setup();

    render(<LanguageToggle />, { wrapper: I18nWrapper });
    await user.click(screen.getByRole("button", { name: "EN" }));

    expect(document.cookie).toContain("NEXT_LOCALE=en");
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("click en el locale activo no recarga", async () => {
    const reload = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, reload },
    });
    const user = userEvent.setup();

    render(<LanguageToggle />, { wrapper: I18nWrapper });
    await user.click(screen.getByRole("button", { name: "ES" }));

    expect(reload).not.toHaveBeenCalled();
  });
});
