import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { I18nWrapper } from "@/test/i18n-wrapper";

import { QuoteComparison } from "./QuoteComparison";

describe("QuoteComparison", () => {
  it("renderiza las 3 cotizaciones demo con badge 'demo data'", () => {
    render(<QuoteComparison />, { wrapper: I18nWrapper });
    const demoRows = screen.getAllByTestId("quote-demo-row");
    expect(demoRows).toHaveLength(3);
    // Cada fila tiene el badge demo data
    for (const row of demoRows) {
      expect(within(row).getByText(/demo data/i)).toBeInTheDocument();
    }
  });

  it("muestra fila 'Nuestra estimación' cuando se pasa ourEstimate", () => {
    render(
      <QuoteComparison
        ourEstimate={{
          capacity_kw: 5,
          investment_mxn: 110_000,
          panels: 10,
          payback_years: 4.5,
        }}
      />,
      { wrapper: I18nWrapper },
    );
    const ours = screen.getByTestId("quote-our-estimate");
    expect(ours).toBeInTheDocument();
    expect(within(ours).getByText(/Nuestra estimación/i)).toBeInTheDocument();
    expect(within(ours).getByText(/5\.0 kWp/)).toBeInTheDocument();
    expect(within(ours).getByText(/4\.5 años/)).toBeInTheDocument();
  });

  it("el botón añadir abre el form con campos requeridos", async () => {
    const user = userEvent.setup();
    render(<QuoteComparison />, { wrapper: I18nWrapper });
    await user.click(screen.getByRole("button", { name: /añadir mi cotización/i }));
    expect(screen.getByLabelText(/Nombre del instalador/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Precio total/i)).toBeInTheDocument();
  });

  it("añade cotización propia y aparece en la tabla sin badge demo", async () => {
    const user = userEvent.setup();
    render(<QuoteComparison />, { wrapper: I18nWrapper });
    await user.click(screen.getByRole("button", { name: /añadir mi cotización/i }));

    await user.type(screen.getByLabelText(/Nombre del instalador/i), "Solartec MX");
    await user.type(screen.getByLabelText(/Capacidad/i), "5.5");
    await user.type(screen.getByLabelText(/Precio total/i), "135000");
    await user.click(screen.getByRole("button", { name: /añadir a la comparativa/i }));

    const userRows = screen.getAllByTestId("quote-user-row");
    expect(userRows).toHaveLength(1);
    expect(within(userRows[0]).getByText(/Solartec MX/)).toBeInTheDocument();
    expect(within(userRows[0]).queryByText(/demo data/i)).not.toBeInTheDocument();
  });

  it("rechaza submission con campos vacíos", async () => {
    const user = userEvent.setup();
    render(<QuoteComparison />, { wrapper: I18nWrapper });
    await user.click(screen.getByRole("button", { name: /añadir mi cotización/i }));
    await user.click(screen.getByRole("button", { name: /añadir a la comparativa/i }));
    expect(
      screen.getByText(/Llena al menos instalador, capacidad y precio/i),
    ).toBeInTheDocument();
    // No se añadió ninguna fila user
    expect(screen.queryAllByTestId("quote-user-row")).toHaveLength(0);
  });

  it("permite remover cotización propia (no las demo)", async () => {
    const user = userEvent.setup();
    render(<QuoteComparison />, { wrapper: I18nWrapper });
    await user.click(screen.getByRole("button", { name: /añadir mi cotización/i }));
    await user.type(screen.getByLabelText(/Nombre del instalador/i), "TestCo");
    await user.type(screen.getByLabelText(/Capacidad/i), "4");
    await user.type(screen.getByLabelText(/Precio total/i), "100000");
    await user.click(screen.getByRole("button", { name: /añadir a la comparativa/i }));

    expect(screen.getAllByTestId("quote-user-row")).toHaveLength(1);
    await user.click(screen.getByLabelText(/Quitar.*TestCo/i));
    expect(screen.queryAllByTestId("quote-user-row")).toHaveLength(0);
    // Las 3 demo siguen ahí
    expect(screen.getAllByTestId("quote-demo-row")).toHaveLength(3);
  });
});
