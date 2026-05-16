import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright E2E config — Sprint 4 (P0.2).
 *
 * Estrategia DEMO LIVE: el test arranca uvicorn (backend real) y next dev
 * (frontend real) en paralelo y pega APIs externas reales (PVGIS, Overpass).
 * NO usamos mocks de backend ni stubs de números — decisión CEO 2026-05-15:
 * los valores en pantalla durante el test deben ser auténticos.
 *
 * Consecuencia: el test depende de internet y de la disponibilidad de PVGIS.
 * Si PVGIS está caído, el test falla — eso es CORRECTO (queremos saberlo).
 *
 * Para correr:
 *   cd web && npm run e2e          # CLI
 *   cd web && npm run e2e:ui       # UI mode interactivo
 */
export default defineConfig({
  testDir: "./e2e",
  // PVGIS suele responder en 2-5s; capacidad de tolerancia generosa por flakiness.
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,           // 1 worker — backend FastAPI no es multi-process
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3000",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: "retain-on-failure",
  },
  webServer: [
    {
      // uvicorn local sin reload (más estable durante tests). cwd queda en
      // web/, por eso usamos ../.venv/bin/uvicorn (relativo a esta carpeta).
      command:
        "../.venv/bin/uvicorn solarscan_mx.api.main:app --host 127.0.0.1 --port 8000 --log-level warning --app-dir ../src",
      url: "http://127.0.0.1:8000/health",
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      command: "npm run dev",
      url: "http://localhost:3000",
      reuseExistingServer: !process.env.CI,
      timeout: 90_000,
      stdout: "ignore",
      stderr: "pipe",
    },
  ],
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
