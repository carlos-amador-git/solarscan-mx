/**
 * SiteNav — Sprint N.
 *
 * Verifica que la nav compartida renderiza los enlaces principales
 * (Inicio, Mis cálculos) y marca el actual con aria-current="page".
 */
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";

import { SiteNav } from "./SiteNav";

const messages = {
  siteNav: {
    ariaLabel: "Navegación principal",
    home: "Inicio",
    misCalculos: "Mis cálculos",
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
  it("renderiza los enlaces de navegación principales", () => {
    renderWithIntl(<SiteNav current="home" />);
    expect(screen.getByRole("link", { name: "Inicio" })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Mis cálculos" }),
    ).toBeInTheDocument();
  });

  it("marca aria-current='page' en el enlace activo", () => {
    renderWithIntl(<SiteNav current="mis-calculos" />);
    const calcLink = screen.getByRole("link", { name: "Mis cálculos" });
    expect(calcLink).toHaveAttribute("aria-current", "page");
    const homeLink = screen.getByRole("link", { name: "Inicio" });
    expect(homeLink).not.toHaveAttribute("aria-current");
  });

  it("incluye LanguageToggle", () => {
    renderWithIntl(<SiteNav current="home" />);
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
