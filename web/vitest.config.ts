import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

/**
 * Vitest config — Sprint C-Vitest.
 *
 * Tests unitarios para componentes/helpers de frontend. Playwright sigue
 * cubriendo flujos E2E. Vitest cubre lo que no necesita un browser real
 * (helpers puros, validación de fetch wrappers con mocks, render de
 * componentes con RTL).
 */
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    exclude: ["node_modules", ".next", "e2e"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
