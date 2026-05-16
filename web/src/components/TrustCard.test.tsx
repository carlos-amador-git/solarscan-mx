import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { TrustCard } from "./TrustCard";

describe("TrustCard", () => {
  it("renderiza heading semántico aria-labelled", () => {
    render(<TrustCard />);
    const region = screen.getByRole("region", {
      name: /Por qué confiar en este estimador/i,
    });
    expect(region).toBeInTheDocument();
  });

  it("muestra los 3 pilares como h3 distintos", () => {
    render(<TrustCard />);
    expect(
      screen.getByRole("heading", { name: /Código abierto/i, level: 3 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Fuentes oficiales/i, level: 3 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /API pública/i, level: 3 }),
    ).toBeInTheDocument();
  });

  it("el pilar Open source linka al repo de GitHub", () => {
    render(<TrustCard />);
    const link = screen.getByRole("link", { name: /Ver repositorio/i });
    expect(link).toHaveAttribute("href", "https://github.com/MarxCha/solarscan-mx");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("Fuentes oficiales y API pública linkean a /api (internal)", () => {
    render(<TrustCard />);
    const dataset = screen.getByRole("link", { name: /Ver dataset/i });
    const docs = screen.getByRole("link", { name: /Documentación/i });
    expect(dataset).toHaveAttribute("href", "/api");
    expect(docs).toHaveAttribute("href", "/api");
  });

  it("no contiene emojis (design-standards)", () => {
    const { container } = render(<TrustCard />);
    const text = container.textContent || "";
    // Emoji range básico
    expect(text).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
  });
});
