/**
 * SiteNav — Sprint F5.
 *
 * Verifica que la nav compartida renderiza los 3 enlaces (Inicio,
 * Evaluación, API) y marca el actual con aria-current="page".
 */
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";

import { SiteNav } from "./SiteNav";

const messages = {
  siteNav: {
    ariaLabel: "Navegación principal",
    home: "Inicio",
    evaluacion: "Evaluación",
    api: "API",
  },
  languageToggle: {
    label: "Idioma",
    es: "Español",
    en: "English",
  },
};

function renderWithIntl(node: React.ReactNode) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      {node}
    </NextIntlClientProvider>,
  );
}

describe("SiteNav", () => {
  it("renderiza los 3 enlaces de navegación", () => {
    renderWithIntl(<SiteNav current="home" />);
    expect(screen.getByRole("link", { name: "Inicio" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Evaluación" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "API" })).toBeInTheDocument();
  });

  it("marca aria-current='page' en el enlace activo", () => {
    renderWithIntl(<SiteNav current="evaluacion" />);
    const evalLink = screen.getByRole("link", { name: "Evaluación" });
    expect(evalLink).toHaveAttribute("aria-current", "page");
    const homeLink = screen.getByRole("link", { name: "Inicio" });
    expect(homeLink).not.toHaveAttribute("aria-current");
  });

  it("incluye LanguageToggle", () => {
    renderWithIntl(<SiteNav current="api" />);
    // LanguageToggle expone una región con label "Idioma".
    expect(screen.getByText("Idioma")).toBeInTheDocument();
  });

  it("nav tiene aria-label accesible", () => {
    renderWithIntl(<SiteNav current="home" />);
    expect(
      screen.getByRole("navigation", { name: "Navegación principal" }),
    ).toBeInTheDocument();
  });

  it("touch targets en mobile ≥44px (min-h-11)", () => {
    renderWithIntl(<SiteNav current="home" />);
    const homeLink = screen.getByRole("link", { name: "Inicio" });
    expect(homeLink.className).toContain("min-h-11");
  });
});
