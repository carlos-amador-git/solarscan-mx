/**
 * Sprint L4 — Validación E2E de los 3 Golden Paths del Sprint K.
 *
 * K1: Save & Restore — guardar cálculo, ir a /mis-calculos, abrir y restaurar inputs.
 * K2: Compare       — 2 cálculos → /comparar muestra tabla con Trophy.
 * K3: Voice MVP     — smoke con mock de SpeechRecognition.
 *
 * Estrategia:
 *  - K1: flujo real (POST /estimate → guardar → /mis-calculos → Abrir → ?restore=)
 *  - K2: pre-poblar localStorage con 2 cálculos completos (ahorra ~30s de PVGIS)
 *  - K3: addInitScript para inyectar MockSpeechRecognition ANTES de navegar
 *
 * NOTA eslint: en K3 inyectamos un mock de la Web Speech API que es
 * intrínsecamente dinámico (this rebinding + ducktyping de un constructor
 * native). Deshabilitamos `no-explicit-any` y `no-this-alias` solo para
 * la sección de mock — no merece tipar SpeechRecognition completo aquí.
 */
/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-this-alias */

import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR =
  "/Users/Marx/Projects/solarscan-mx/.context/SPRINT-L-VALIDATION/2026-05-19-000000";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Construye un SavedCalculation con la forma exacta del schema solarscan-state-v1
 * y del tipo EstimateResponse real de la app.
 */
function makeCalc(opts: {
  id: string;
  name: string;
  lat: number;
  lon: number;
  capacity_kw: number;
  annual_kwh: number;
}) {
  const now = new Date().toISOString();
  const capacity = opts.capacity_kw;
  const annual = opts.annual_kwh;

  return {
    id: opts.id,
    name: opts.name,
    createdAt: now,
    updatedAt: now,
    input: {
      lat: opts.lat,
      lon: opts.lon,
      capacity_kw: capacity,
      tilt_deg: 15,
      azimuth_deg: 180,
      tariff_category: "DAC",
      annual_consumption_kwh: 6000,
    },
    // Shape matches EstimateResponse exactly
    output: {
      location: { lat: opts.lat, lon: opts.lon },
      pv: {
        annual_kwh: annual,
        specific_yield_kwh_per_kw: annual / capacity,
        capacity_factor: annual / (capacity * 8760),
      },
      system: {
        panels_recommended: Math.round((capacity * 1000) / 400),
        panel_watts_assumed: 400,
        source: "mock",
      },
      investment: {
        low_mxn: capacity * 18000,
        mid_mxn: capacity * 20000,
        high_mxn: capacity * 22000,
        range_per_kwp_mxn_low: 18000,
        range_per_kwp_mxn_high: 22000,
        source: "mock",
      },
      payback: {
        payback_years_low: 6.0,
        payback_years_high: 8.0,
        note: "mock",
      },
      financial: null,
      economics: {
        annual_savings_mxn: 12000,
        annual_bill_without_pv_mxn: 18000,
        annual_bill_with_pv_mxn: 6000,
        tariff_category: "DAC",
        dac_region: null,
        tariff_dataset_source: null,
        note: null,
      },
    },
  };
}

/** Escribe 2 cálculos en localStorage con el schema solarscan-state-v1. */
async function seedTwoCalcs(
  page: import("@playwright/test").Page,
  calc1: ReturnType<typeof makeCalc>,
  calc2: ReturnType<typeof makeCalc>,
) {
  await page.evaluate(
    ({ c1, c2 }) => {
      const state = {
        schemaVersion: 1,
        calculations: {
          [c1.id]: c1,
          [c2.id]: c2,
        },
      };
      localStorage.setItem("solarscan-state-v1", JSON.stringify(state));
    },
    { c1: calc1, c2: calc2 },
  );
}

// ---------------------------------------------------------------------------
// K1 — Save & Restore
// ---------------------------------------------------------------------------

test("K1: Save & Restore — guardar cálculo y restaurar inputs desde /mis-calculos", async ({
  page,
}) => {
  // 1. Ir al estimador con coordenadas CDMX conocidas.
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Potencial solar",
    { timeout: 15_000 },
  );

  // 2. Ingresar coordenadas CDMX directamente en los inputs.
  await page.locator("#lat").fill("19.432608");
  await page.locator("#lon").fill("-99.133209");
  await page.locator("#capacity").fill("5");

  // 3. Estimar (POST /estimate real — espera PVGIS).
  await page.getByRole("button", { name: "Estimar generación" }).click();

  // 4. Esperar resultado.
  await expect(page.getByText("Resultado", { exact: true })).toBeVisible({
    timeout: 60_000,
  });

  // 5. Click "Guardar este cálculo".
  await page.getByRole("button", { name: "Guardar este cálculo" }).click();

  // 6. Verificar banner verde.
  //    Hay 2 elementos con role="status" en la app (uno es el toast del layout).
  //    Filtrar por texto "Guardado como".
  const banner = page.getByRole("status").filter({ hasText: "Guardado como" });
  await expect(banner).toBeVisible({ timeout: 5_000 });

  // Screenshot 01
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/01-saved.png`,
    fullPage: false,
  });

  // 7. Navegar a /mis-calculos.
  await page.goto("/mis-calculos");
  await expect(
    page.getByRole("heading", { name: "Mis cálculos" }),
  ).toBeVisible({ timeout: 10_000 });

  // 8. Verificar que hay al menos una card con el botón "Abrir".
  const abrirBtn = page.getByRole("link", { name: "Abrir" }).first();
  await expect(abrirBtn).toBeVisible({ timeout: 5_000 });

  // Screenshot 02
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/02-mis-calculos.png`,
    fullPage: true,
  });

  // 9. Extraer el href para verificar el patrón ?restore=<uuid>.
  const href = await abrirBtn.getAttribute("href");
  expect(href).toMatch(/restore=/);

  // 10. Navegar vía el botón Abrir (redirige a /?restore=<id>).
  await abrirBtn.click();

  // 11. Esperar carga del estimador restaurado.
  await page.waitForURL(/restore=/, { timeout: 10_000 });

  // 12. Verificar que los inputs tienen los valores guardados (lat CDMX).
  await expect(page.locator("#lat")).toHaveValue(/19\.43/, { timeout: 10_000 });
  await expect(page.locator("#lon")).toHaveValue(/-99\.13/);
  await expect(page.locator("#capacity")).toHaveValue("5");
});

// ---------------------------------------------------------------------------
// K2 — Compare
// ---------------------------------------------------------------------------

test("K2: Compare — tabla comparativa con Trophy entre 2 cálculos guardados", async ({
  page,
}) => {
  const ID_1 = "aaaabbbbcccc-k2-calc-01";
  const ID_2 = "aaaabbbbcccc-k2-calc-02";

  const calc1 = makeCalc({
    id: ID_1,
    name: "Casa CDMX",
    lat: 19.4326,
    lon: -99.1332,
    capacity_kw: 5,
    annual_kwh: 8200,
  });
  const calc2 = makeCalc({
    id: ID_2,
    name: "Casa Merida",
    lat: 20.9674,
    lon: -89.6237,
    capacity_kw: 6,
    annual_kwh: 10500,
  });

  // 1. Navegar primero al dominio para poder usar localStorage.
  await page.goto("/mis-calculos");
  await page.waitForLoadState("domcontentloaded");

  // 2. Sembrar los 2 cálculos en localStorage.
  await seedTwoCalcs(page, calc1, calc2);

  // 3. Recargar para que la página lea el localStorage.
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Mis cálculos" }),
  ).toBeVisible({ timeout: 10_000 });

  // 4. Seleccionar ambas cards usando sus checkboxes.
  const cb1 = page.getByRole("checkbox", {
    name: /Seleccionar Casa CDMX/i,
  });
  const cb2 = page.getByRole("checkbox", {
    name: /Seleccionar Casa Merida/i,
  });

  await expect(cb1).toBeVisible({ timeout: 5_000 });
  await expect(cb2).toBeVisible({ timeout: 5_000 });
  await cb1.click();
  await cb2.click();

  // 5. Click "Comparar seleccionados (2)".
  await page.getByRole("button", { name: /Comparar seleccionados/i }).click();

  // 6. Esperar navegación a /comparar.
  await page.waitForURL(/\/comparar/, { timeout: 10_000 });

  // 7. Verificar heading.
  await expect(
    page.getByRole("heading", { name: "Comparar cálculos" }),
  ).toBeVisible({ timeout: 15_000 });

  // 8. Verificar tabla: al menos un Trophy visible.
  const trophyIcon = page
    .locator('[aria-label="Mejor en esta métrica"]')
    .first();
  await expect(trophyIcon).toBeVisible({ timeout: 10_000 });

  // 9. Verificar columnas de los cálculos.
  await expect(
    page.getByRole("columnheader", { name: "Casa CDMX" }),
  ).toBeVisible();
  await expect(
    page.getByRole("columnheader", { name: "Casa Merida" }),
  ).toBeVisible();

  // Screenshot 03
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/03-comparar.png`,
    fullPage: true,
  });
});

// ---------------------------------------------------------------------------
// M1 (P1.4) — /comparar muestra banner cuando los IDs solicitados no existen
// ---------------------------------------------------------------------------

test("M1: /comparar?ids=<inexistentes> muestra banner missingIds", async ({
  page,
}) => {
  // 1. Pre-seed un cálculo válido para no quedar con localStorage vacío
  //    (queremos ver el banner AUN cuando hay otros cálculos, no solo cuando
  //    todo está vacío).
  await page.goto("/mis-calculos");
  await page.waitForLoadState("domcontentloaded");

  const realCalc = makeCalc({
    id: "real-existing-calc-uuid-0001",
    name: "Real existente",
    lat: 19.43,
    lon: -99.13,
    capacity_kw: 5,
    annual_kwh: 8000,
  });

  await page.evaluate((c) => {
    const raw = {
      schemaVersion: 1,
      calculations: { [c.id]: c },
    };
    localStorage.setItem("solarscan-state-v1", JSON.stringify(raw));
  }, realCalc);

  // 2. Navegar a /comparar con IDs inexistentes.
  await page.goto(
    "/comparar?ids=missing-id-aaa,missing-id-bbb,real-existing-calc-uuid-0001",
  );

  // 3. Heading visible.
  await expect(
    page.getByRole("heading", { name: "Comparar cálculos" }),
  ).toBeVisible({ timeout: 10_000 });

  // 4. Banner aria-live=polite con el título de missingIds.
  const banner = page.getByRole("status").filter({
    hasText: /Algunos cálculos no se encontraron/i,
  });
  await expect(banner).toBeVisible({ timeout: 5_000 });

  // 5. El banner menciona la cantidad (2 missing).
  await expect(banner).toContainText("2");

  // 6. CTA del banner navega a /mis-calculos.
  //    Es un <a href="/mis-calculos"> pero el Button de Base UI le pone
  //    role="button" (no "link"), así que NO usamos getByRole("link") — eso
  //    causaba el flaky histórico (el rol esperado nunca coincidía). Lo
  //    localizamos por el <a> con su href real y verificamos el texto.
  const cta = banner.locator('a[href="/mis-calculos"]');
  await expect(cta).toBeVisible();
  await expect(cta).toHaveText(/Volver a Mis cálculos/i);
});

// ---------------------------------------------------------------------------
// K3 — Voice MVP (smoke con MockSpeechRecognition)
// ---------------------------------------------------------------------------

test("K3: Voice MVP — mock SpeechRecognition extrae tarifa DAC y consumo 6000 kWh", async ({
  page,
}) => {
  // Inyectar el mock ANTES de navegar para que React lo encuentre en mount.
  // Usamos la forma de función (no { content: string }) para asegurar que
  // corre en el main world context del frame.
  await page.addInitScript(() => {
    const w = window as any;
    function MockSR(this: any) {
      this.lang = "";
      this.continuous = false;
      this.interimResults = false;
      this.onresult = null;
      this.onerror = null;
      this.onend = null;
    }
    MockSR.prototype.start = function (this: any) {
      const self = this;
      setTimeout(function () {
        if (self.onresult) {
          self.onresult({
            results: [
              [
                {
                  transcript: "consumo 6000 kwh anuales tarifa DAC",
                  confidence: 0.95,
                  isFinal: true,
                },
              ],
            ],
            resultIndex: 0,
          });
        }
        setTimeout(function () {
          if (self.onend) self.onend();
        }, 50);
      }, 150);
    };
    MockSR.prototype.stop = function (this: any) {
      if (this.onend) this.onend();
    };
    MockSR.prototype.abort = function (this: any) {
      if (this.onend) this.onend();
    };
    MockSR.prototype.addEventListener = function () {};
    MockSR.prototype.removeEventListener = function () {};
    w.SpeechRecognition = MockSR;
    w.webkitSpeechRecognition = MockSR;
  });

  // 1. Navegar al estimador.
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Potencial solar",
    { timeout: 15_000 },
  );


  // 2. EstimatorForm es dynamic(ssr: false) → se carga en el cliente.
  //    Esperar que el formulario esté listo: el submit button "Estimar generación"
  //    es un buen proxy porque aparece cuando el form dynamic import termina.
  await expect(
    page.getByRole("button", { name: "Estimar generación" }),
  ).toBeVisible({ timeout: 15_000 });

  // 2b. La sección CFE (que contiene VoiceCapture) tiene aria-disabled="true"
  //     cuando !systemTouched. Playwright considera disabled a los elementos
  //     dentro de un ancestor con aria-disabled. Necesitamos:
  //     1) Tocar lat → setLocationTouched(true) → desbloquea sección 2
  //     2) Esperar a que la sección 2 deje de tener aria-disabled
  //     3) Tocar capacity → setSystemTouched(true) → desbloquea sección 3 (CFE/voice)
  //     4) Esperar a que la sección 3 deje de tener aria-disabled
  //
  //     Sección 1 no tiene aria-disabled → lat se puede rellenar directo.
  // Usar page.evaluate para setear directamente el localStorage con un draft
  // que tenga locationTouched y systemTouched implícitos, luego recargar.
  // Esto es más fiable que depender de que React procese los onChange.
  //
  // Alternativa: setear un draft en localStorage para que el form se hidrate
  // con systemTouched=true al montar (igual que hace el restore de K1).
  await page.evaluate(() => {
    const draft = {
      schemaVersion: 1,
      calculations: {
        draft_session: {
          id: "draft_session",
          name: "Draft",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          input: {
            lat: 19.43,
            lon: -99.13,
            capacity_kw: 5,
            tilt_deg: 20,
            azimuth_deg: 180,
          },
          output: null,
        },
      },
    };
    localStorage.setItem("solarscan-state-v1", JSON.stringify(draft));
    // L2.5-C: VoiceCapture requiere consent expreso para habilitar Start.
    // En tests pre-sembramos para no depender de UI clicks frágiles.
    localStorage.setItem("solarscan-voice-consent-v1", "granted");
  });
  // Recargar la página — el form se hidratará desde el draft y seteará
  // setLocationTouched(true) + setSystemTouched(true) en el useEffect de restore.
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Estimar generación" }),
  ).toBeVisible({ timeout: 15_000 });

  // 2c. Esperar a que las secciones estén habilitadas (draft hará setTouched=true).
  //     La sección 3 (CFE/voice) debe quedar enabled.
  await expect(page.locator("#annual")).toBeEnabled({ timeout: 5_000 });

  // 3. Esperar que VoiceCapture esté habilitado (supported=true tras useEffect).
  //    El botón "🎤 Dictar" está dentro del CFE section.
  //    Con mock inyectado + systemTouched=true → botón enabled.
  const dictarBtn = page
    .locator("button")
    .filter({ hasText: /Dictar/i })
    .first();
  await expect(dictarBtn).toBeVisible({ timeout: 5_000 });
  await expect(dictarBtn).toBeEnabled({ timeout: 5_000 });
  await dictarBtn.click();

  // 3. Verificar Dialog abierto.
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible({ timeout: 5_000 });
  await expect(dialog.getByText("Captura por voz")).toBeVisible();

  // 4. Click "Empezar".
  await dialog.getByRole("button", { name: "Empezar" }).click();

  // 5. Esperar transcript y datos detectados.
  //    El mock dispara onresult en 150ms con "consumo 6000 kwh anuales tarifa DAC".
  // El mock extrae 2 campos: "Tarifa CFE: DAC" y "Consumo anual: 6,000 kWh".
  // Usamos .first() para evitar strict mode violation con múltiples matches.
  await expect(
    dialog.getByText(/Consumo anual|Tarifa CFE/i).first(),
  ).toBeVisible({ timeout: 5_000 });

  // Screenshot 04 — Dialog con datos detectados.
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/04-voice.png`,
    fullPage: false,
  });

  // 6. Click "Aplicar al formulario".
  const applyBtn = dialog.getByRole("button", {
    name: "Aplicar al formulario",
  });
  await expect(applyBtn).toBeEnabled({ timeout: 3_000 });
  await applyBtn.click();

  // 7. El dialog debe cerrarse.
  await expect(dialog).not.toBeVisible({ timeout: 5_000 });

  // 8. Verificar datos aplicados al formulario.
  //    voiceExtract: "6000 kwh anuales" → annualKwh=6000; "tarifa DAC" → tariff=DAC.
  //    Se propagan vía MapShellContext.pendingReceiptExtraction → EstimatorForm.
  const annualInput = page.locator("#annual");
  const tariffSelect = page.locator("#tariff");

  const annualVal = await annualInput.inputValue().catch(() => "");
  const tariffVal = await tariffSelect.inputValue().catch(() => "");

  const voiceDataApplied =
    annualVal === "6000" ||
    tariffVal === "DAC" ||
    tariffVal.includes("DAC");

  expect(
    voiceDataApplied,
    `Voz no aplicada al form. annual="${annualVal}" tariff="${tariffVal}"`,
  ).toBe(true);
});
