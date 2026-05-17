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
  // Vite intenta cargar el postcss.config.mjs del proyecto (Tailwind v4)
  // cuando ve `import "*.css"` (p.ej. `leaflet/dist/leaflet.css`). Ese
  // postcss config solo es válido en build de Next, no en el grafo de
  // tests. Forzamos PostCSS vacío para tests.
  css: {
    postcss: {
      plugins: [],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
