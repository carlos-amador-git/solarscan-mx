/**
 * AzimuthCompass — tests Sprint G4.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AzimuthCompass } from "./AzimuthCompass";

describe("AzimuthCompass", () => {
  it("renderiza los 4 cardinales N/E/S/O", () => {
    render(<AzimuthCompass value={180} onChange={() => {}} />);
    expect(screen.getByText("N")).toBeInTheDocument();
    expect(screen.getByText("E")).toBeInTheDocument();
    expect(screen.getByText("S")).toBeInTheDocument();
    expect(screen.getByText("O")).toBeInTheDocument();
  });

  it("click en S llama a onChange con 180", () => {
    const onChange = vi.fn();
    render(<AzimuthCompass value={0} onChange={onChange} />);
    fireEvent.click(screen.getByText("S"));
    expect(onChange).toHaveBeenCalledWith(180);
  });

  it("click en E llama a onChange con 90", () => {
    const onChange = vi.fn();
    render(<AzimuthCompass value={0} onChange={onChange} />);
    fireEvent.click(screen.getByText("E"));
    expect(onChange).toHaveBeenCalledWith(90);
  });

  it("muestra el azimut actual en el title (a11y)", () => {
    render(<AzimuthCompass value={135} onChange={() => {}} />);
    expect(screen.getByText(/orientación actual: 135°/i)).toBeInTheDocument();
  });

  it("normaliza valores negativos a [0, 360)", () => {
    render(<AzimuthCompass value={-90} onChange={() => {}} />);
    // -90 normalizado = 270 (oeste)
    expect(screen.getByText(/orientación actual: 270°/i)).toBeInTheDocument();
  });

  it("normaliza valores > 360 a [0, 360)", () => {
    render(<AzimuthCompass value={540} onChange={() => {}} />);
    // 540 % 360 = 180
    expect(screen.getByText(/orientación actual: 180°/i)).toBeInTheDocument();
  });
});
