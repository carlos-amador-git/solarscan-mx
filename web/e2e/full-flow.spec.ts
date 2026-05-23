/**
 * Sprint 4 (P0.2) — E2E live demo recorre el flujo principal.
 *
 * Sin mocks ni stubs: backend real + frontend real. PVGIS y Overpass
 * deben responder durante el test (decisión CEO 2026-05-15).
 *
 * Sprint G2 (2026-05-17): el preset "Nicolás Romero" botón se reemplazó
 * por el LocationSearch (autocomplete). Los defaults del form siguen
 * siendo lat=19.62, lon=-99.32 (centro de Nicolás Romero), así que
 * los tests que solo necesitan un punto válido pueden submit directo.
 *
 * Cobertura:
 *  1. Home renderiza con el header y el form.
 *  2. Defaults de form llenan las coordenadas (19.62, -99.32).
 *  3. Submit dispara POST /estimate con PVGIS real.
 *  4. La card "Resultado" aparece con kWh anual numérico.
 *  5. El disclaimer del sesgo motor PV (Sprint 3A) está visible.
 *  6. Captura manual: tabs XML/Manual, llenar form, /ingest/cfe-manual.
 */
import { expect, test } from "@playwright/test";

test.describe("Estimador — flujo principal", () => {
  test("home → defaults Nicolás Romero → estimar → resultado + disclaimer", async ({
    page,
  }) => {
    await page.goto("/");

    // 1. Header presente
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Potencial solar");

    // 2. Defaults del form: lat=19.62, lon=-99.32 (Nicolás Romero)
    // Sprint N: Usamos getByRole('textbox') para evitar ambigüedad con iconos de ayuda.
    await expect(page.getByRole("textbox", { name: "Latitud" })).toHaveValue(
      "19.62",
    );
    await expect(page.getByRole("textbox", { name: "Longitud" })).toHaveValue(
      "-99.32",
    );

    // 3. Submit (POST /estimate → PVGIS real). Esperamos generación numérica.
    // Sprint N: En MapFirstShell, el botón puede estar en un step gated.
    // Nos aseguramos de que el sistema esté interactuado si es necesario.
    await page.getByRole("button", { name: "Estimar generación" }).click();

    // 4. Resultado aparece. Usamos timeout largo porque PVGIS puede tardar.
    const resultadoCard = page.getByText("Resultado", { exact: true });
    await expect(resultadoCard).toBeVisible({ timeout: 30_000 });
    const kwhValue = page.getByText("kWh / año");
    await expect(kwhValue).toBeVisible();

    // Screenshot para evidencia del demo
    await page.screenshot({
      path: "test-results/screenshots/estimate-result.png",
      fullPage: true,
    });

    // 5. Disclaimer del sesgo (Sprint 3A) visible — debe contener "+13%" y "+33%"
    const disclaimerHeader = page.getByText(/\+13%.*\+33%/);
    await expect(disclaimerHeader).toBeVisible();
  });
});

test.describe("LocationMap — click-to-bbox (Sprint B1)", () => {
  test("abrir mapa → click pre-llena lat/lon en el form", async ({ page }) => {
    // Sprint N: El botón "Elegir en mapa" puede estar oculto o deshabilitado si no hay interacción.
    // Seteamos un draft básico para habilitar todas las secciones.
    await page.goto("/");
    await page.evaluate(() => {
      const state = {
        schemaVersion: 1,
        calculations: {
          draft_session: {
            id: "draft_session",
            name: "Draft",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            input: {
              lat: 19.62,
              lon: -99.32,
              capacity_kw: 5,
              tilt_deg: 20,
              azimuth_deg: 180,
            },
            output: null,
          },
        },
      };
      localStorage.setItem("solarscan-state-v1", JSON.stringify(state));
    });
    await page.reload();

    // Sprint N: En MapFirstShell el mapa SIEMPRE está visible en el fondo.
    // No hay botón "Elegir en mapa" para abrirlo (está oculto vía !mapShell).
    // El mapa carga vía next/dynamic — esperamos el contenedor Leaflet
    const mapContainer = page.locator(".leaflet-container").first();
    await expect(mapContainer).toBeVisible({ timeout: 15_000 });

    // Esperar a que las tiles OSM carguen (al menos una)
    await expect(page.locator(".leaflet-tile-loaded").first()).toBeVisible({
      timeout: 15_000,
    });

    // Capturar valores actuales antes del click
    // Sprint N: Usamos getByRole('textbox') para evitar ambigüedad.
    const latInput = page.getByRole("textbox", { name: "Latitud" });
    const latBefore = await latInput.inputValue();

    // Click en el centro del mapa
    const box = await mapContainer.boundingBox();
    if (!box) throw new Error("mapContainer sin bounding box");
    await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.6);

    // Esperar update del input (poll hasta que cambie)
    await expect
      .poll(async () => await latInput.inputValue(), {
        timeout: 10_000,
      })
      .not.toBe(latBefore);

    // Verificar formato: 6 decimales
    const latAfter = await latInput.inputValue();
    const lonAfter = await page
      .getByRole("textbox", { name: "Longitud" })
      .inputValue();
    expect(latAfter).toMatch(/^-?\d+\.\d{1,6}$/);
    expect(lonAfter).toMatch(/^-?\d+\.\d{1,6}$/);
  });
});

test.describe("LeadForm — captura opcional LFPDPPP (Sprint B3)", () => {
  test("submit con consent → ack memory_only + lead_id UUID", async ({
    page,
  }) => {
    await page.goto("/");

    // Disparar un /estimate para que aparezca el LeadForm en el result card
    // (defaults del form ya son Nicolás Romero 19.62/-99.32)
    await page.getByRole("button", { name: "Estimar generación" }).click();

    // Esperar resultado
    await expect(page.getByText("Resultado", { exact: true })).toBeVisible({
      timeout: 30_000,
    });

    // El LeadForm está al final del card; scrollearlo a la vista
    const leadHeading = page.getByRole("heading", {
      name: /Quieres conectar con un instalador/i,
    });
    await leadHeading.scrollIntoViewIfNeeded();
    await expect(leadHeading).toBeVisible();

    // Llenar email + consent
    await page.getByLabel("Email").fill("demo-e2e@example.com");
    // El consent es un shadcn Checkbox (span role=checkbox + input hidden)
    await page
      .getByRole("checkbox", { name: /Acepto el tratamiento/i })
      .click();

    // Enviar
    await page.getByRole("button", { name: "Enviar" }).click();

    // Verificar ack visible (next_steps incluye "NO fue almacenada")
    await expect(
      page.getByText(/NO fue almacenada/i),
    ).toBeVisible({ timeout: 15_000 });

    // Política de datos memory_only debe aparecer
    await expect(
      page.getByText(/tus datos NO fueron persistidos/i),
    ).toBeVisible();
  });

  test("submit sin consent → error visible, no envía", async ({ page }) => {
    await page.goto("/");

    // defaults del form ya son Nicolás Romero
    await page.getByRole("button", { name: "Estimar generación" }).click();
    await expect(page.getByText("Resultado", { exact: true })).toBeVisible({
      timeout: 30_000,
    });

    await page
      .getByRole("heading", { name: /Quieres conectar con un instalador/i })
      .scrollIntoViewIfNeeded();

    await page.getByLabel("Email").fill("demo-e2e@example.com");
    // Click Enviar SIN haber marcado consent
    await page.getByRole("button", { name: "Enviar" }).click();

    // Error de cliente: "Debes aceptar el Aviso de Privacidad..."
    await expect(
      page.getByText(/Debes aceptar el Aviso de Privacidad/i),
    ).toBeVisible();

    // Confirmar que ack NO apareció
    await expect(page.getByText(/NO fue almacenada/i)).not.toBeVisible();
  });
});

test.describe("Página /api de documentación pública", () => {
  test("renderiza heading, 3 endpoints y links a /docs + GitHub", async ({
    page,
  }) => {
    await page.goto("/api");

    // Heading
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "API pública de",
    );

    // 3 endpoints documentados
    await expect(page.getByText("/estimate", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("/detect", { exact: true }).first()).toBeVisible();
    await expect(
      page.getByText("/ingest/cfe-manual", { exact: true }).first(),
    ).toBeVisible();

    // Links institucionales
    await expect(
      page.getByRole("link", { name: /OpenAPI interactivo|Abrir \/docs/i }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Código fuente|Ver en GitHub/i }).first(),
    ).toBeVisible();
  });
});

test.describe("Ingesta CFE — captura manual", () => {
  test("tabs XML/Manual + form manual → /ingest/cfe-manual", async ({ page }) => {
    // Sprint N: Habilitamos secciones vía draft.
    await page.goto("/");
    await page.evaluate(() => {
      const state = {
        schemaVersion: 1,
        calculations: {
          draft_session: {
            id: "draft_session",
            name: "Draft",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            input: {
              lat: 19.62,
              lon: -99.32,
              capacity_kw: 5,
              tilt_deg: 20,
              azimuth_deg: 180,
            },
            output: null,
          },
        },
      };
      localStorage.setItem("solarscan-state-v1", JSON.stringify(state));
    });
    await page.reload();

    // Activar la sección de "Usar mi recibo"
    await page.getByRole("button", { name: /Usar mi recibo/i }).click();

    // Aviso de privacidad cargado vía /legal/aviso-privacidad
    // Aceptar el consent — el checkbox shadcn renderiza span[role=checkbox]
    // + un input hidden; el span es el visible/clicable.
    await page
      .getByRole("checkbox", { name: /Acepto el tratamiento/i })
      .click();

    // Cambiar al tab Manual
    await page.getByRole("tab", { name: "Capturar manualmente" }).click();

    // Form manual: tariff + 3 kWh con valores realistas. Usamos selectores
    // por id porque "Categoría tarifaria" como label aparece también en el
    // EstimatorForm (pero queda oculto cuando showUploader=true).
    await page.locator("#tariff").selectOption("1");
    await page.locator("#state").fill("Estado de México");
    await page.locator("#municipality").fill("Nicolás Romero");

    // Llenar 3 inputs de kWh (los primeros)
    const kwhInputs = page.getByPlaceholder("kWh");
    await kwhInputs.nth(0).fill("250");
    await kwhInputs.nth(1).fill("280");
    await kwhInputs.nth(2).fill("300");

    // Submit del form manual
    await page.getByRole("button", { name: "Calcular con estos datos" }).click();

    // ExtractionReview aparece — anclamos al botón "Usar estos datos" que es
    // único del review (no aparece en el form). Eso garantiza que el POST
    // /ingest/cfe-manual completó y el form se reemplazó por el review.
    const confirmBtn = page.getByRole("button", { name: "Usar estos datos" });
    await expect(confirmBtn).toBeVisible({ timeout: 15_000 });

    // Dentro del review verificamos el texto del label de la categoría
    await expect(
      page.getByText("Consumo anual estimado", { exact: true }),
    ).toBeVisible();

    await page.screenshot({
      path: "test-results/screenshots/manual-ingest-review.png",
      fullPage: true,
    });

    // Confirmar para volver al estimador con datos cargados
    await confirmBtn.click();

    // Volvimos al EstimatorForm con annual_consumption_kwh poblado.
    // Usamos id directo porque "Consumo anual" también está en otros lugares.
    await expect(page.locator("#annual")).toHaveValue(/^\d+$/);
  });
});
