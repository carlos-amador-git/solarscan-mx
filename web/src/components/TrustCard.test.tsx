import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { I18nWrapper } from "@/test/i18n-wrapper";

import { TrustCard } from "./TrustCard";

describe("TrustCard", () => {
  it("renderiza heading semántico aria-labelled", () => {
    render(<TrustCard />, { wrapper: I18nWrapper });
    const region = screen.getByRole("region", {
      name: /Qué incluye tu estimación/i,
    });
    expect(region).toBeInTheDocument();
  });

  it("muestra los 3 outputs como h3 distintos", () => {
    render(<TrustCard />, { wrapper: I18nWrapper });
    expect(
      screen.getByRole("heading", { name: /Generación anual/i, level: 3 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Ahorro en factura/i, level: 3 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Tiempo de recuperación/i, level: 3 }),
    ).toBeInTheDocument();
  });

  it("no contiene enlaces hacia repo, dataset o API (decisión CEO 2026-05-17)", () => {
    render(<TrustCard />, { wrapper: I18nWrapper });
    expect(
      screen.queryByRole("link", { name: /repositorio/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /dataset/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /documentación/i }),
    ).not.toBeInTheDocument();
  });

  it("no contiene emojis (design-standards)", () => {
    const { container } = render(<TrustCard />, { wrapper: I18nWrapper });
    const text = container.textContent || "";
    expect(text).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
  });
});
