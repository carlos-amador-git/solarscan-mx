/**
 * LocationSearch — tests Sprint G2.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LocationSearch } from "./LocationSearch";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterEach(() => {
  vi.restoreAllMocks();
});

const mockResponse = (results: unknown[]) =>
  fetchMock.mockResolvedValueOnce({
    ok: true,
    json: async () => ({ results }),
  } as Response);

describe("LocationSearch", () => {
  it("no consulta si query < 2 chars", async () => {
    render(<LocationSearch onSelect={() => {}} />);
    const input = screen.getByPlaceholderText(/busca por municipio/i);
    fireEvent.change(input, { target: { value: "i" } });
    await new Promise((r) => setTimeout(r, 350));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("muestra dropdown con resultados al typear ≥2 chars", async () => {
    mockResponse([
      {
        state_key: "09", state_name: "Ciudad de México",
        mun_key: "007", mun_name: "Iztapalapa",
        full_name: "Iztapalapa, Ciudad de México",
        lat: 19.36, lon: -99.07, centroid_source: "municipal",
      },
    ]);
    render(<LocationSearch onSelect={() => {}} />);
    const input = screen.getByPlaceholderText(/busca por municipio/i);
    fireEvent.change(input, { target: { value: "iztapa" } });

    const item = await screen.findByText("Iztapalapa, Ciudad de México");
    expect(item).toBeInTheDocument();
  });

  it("click en resultado invoca onSelect con coords", async () => {
    mockResponse([
      {
        state_key: "31", state_name: "Yucatán",
        mun_key: "001", mun_name: "Mérida",
        full_name: "Mérida, Yucatán",
        lat: 20.97, lon: -89.59, centroid_source: "municipal",
      },
    ]);
    const onSelect = vi.fn();
    render(<LocationSearch onSelect={onSelect} />);
    const input = screen.getByPlaceholderText(/busca por municipio/i);
    fireEvent.change(input, { target: { value: "merida" } });

    const item = await screen.findByText("Mérida, Yucatán");
    fireEvent.mouseDown(item);

    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ lat: 20.97, lon: -89.59, mun_name: "Mérida" }),
    );
  });

  it("marca state_fallback con caveat visible", async () => {
    mockResponse([
      {
        state_key: "07", state_name: "Chiapas",
        mun_key: "050", mun_name: "Acala",
        full_name: "Acala, Chiapas",
        lat: 16.7569, lon: -93.1292, centroid_source: "state_fallback",
      },
    ]);
    render(<LocationSearch onSelect={() => {}} />);
    fireEvent.change(screen.getByPlaceholderText(/busca por municipio/i), {
      target: { value: "acala" },
    });
    await waitFor(() =>
      expect(screen.getByText(/refina el punto exacto/i)).toBeInTheDocument(),
    );
  });
});
