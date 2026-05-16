import { expect, test } from "@playwright/test";

/**
 * /evaluacion — Sprint E3/E4.
 *
 * Verifica que la página de evaluación PV renderiza correctamente,
 * que llama al backend con debounce, que muestra waterfall + comparativa,
 * y que la metodología cita los papers obligatorios.
 *
 * Los specs usan el backend real (uvicorn corriendo en :8000) configurado
 * en playwright.config.ts.
 */

test.describe("Evaluación experto PV — /evaluacion", () => {
  test("renderiza sticky header + columnas + methodology", async ({ page }) => {
    await page.goto("/evaluacion");

    // Sticky header con título + 3 KPIs (initialmente "—" hasta primera llamada)
    await expect(page.locator("h1").first()).toContainText(/Evaluación|Evaluation/i);
    await expect(page.getByTestId("kpi-annual")).toBeVisible();
    await expect(page.getByTestId("kpi-delta")).toBeVisible();
    await expect(page.getByTestId("kpi-p90")).toBeVisible();

    // Grupos de inputs visibles
    await expect(page.getByTestId("group-case")).toBeVisible();
    await expect(page.getByTestId("group-system")).toBeVisible();
    await expect(page.getByTestId("group-losses")).toBeVisible();

    // Methodology con citas
    await expect(page.getByTestId("methodology-section")).toBeVisible();
    await expect(page.getByTestId("methodology-section")).toContainText("NREL");
    await expect(page.getByTestId("methodology-section")).toContainText("IEC 61724");
    await expect(page.getByTestId("methodology-section")).toContainText("IEA PVPS");
  });

  test("primera llamada al backend rellena el sticky header con kWh real", async ({
    page,
  }) => {
    await page.goto("/evaluacion");
    // Espera ≤8s para que debounce 500ms + backend (~3-5s) termine.
    // El KPI annual debe pasar de "—" a un número formateado con sufijo "kWh/año" o "kWh/year".
    await expect(page.getByTestId("kpi-annual")).toContainText(/kWh/, {
      timeout: 30_000,
    });
  });

  test("waterfall SVG visible con 6 steps después de la respuesta", async ({
    page,
  }) => {
    await page.goto("/evaluacion");
    await expect(page.getByTestId("kpi-annual")).toContainText(/kWh/, {
      timeout: 30_000,
    });
    const svg = page.getByTestId("losses-waterfall-svg");
    await expect(svg).toBeVisible();
    // 6 grupos data-step (uno por LossStep)
    const stepCount = await svg.locator("g[data-step]").count();
    expect(stepCount).toBe(6);
  });

  test("comparison panel muestra ours + PVGIS + delta", async ({ page }) => {
    await page.goto("/evaluacion");
    await expect(page.getByTestId("comparison-panel")).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByTestId("comparison-panel")).toContainText(/solarscan-mx/);
    await expect(page.getByTestId("comparison-panel")).toContainText(/PVGIS/);
  });

  test("uncertainty panel muestra P50/P90/P95", async ({ page }) => {
    await page.goto("/evaluacion");
    await expect(page.getByTestId("uncertainty-panel")).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByTestId("uncertainty-panel")).toContainText(/P50/);
    await expect(page.getByTestId("uncertainty-panel")).toContainText(/P90/);
    await expect(page.getByTestId("uncertainty-panel")).toContainText(/P95/);
  });

  test("download buttons visibles con case signature", async ({ page }) => {
    await page.goto("/evaluacion");
    await expect(page.getByTestId("download-panel")).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole("button", { name: /JSON/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /CSV/i })).toBeVisible();
    await expect(page.getByTestId("download-panel")).toContainText(/Case sig:/);
  });
});
