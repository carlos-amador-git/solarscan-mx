import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Cleanup DOM entre tests (RTL no lo hace solo en Vitest).
afterEach(() => {
  cleanup();
});
