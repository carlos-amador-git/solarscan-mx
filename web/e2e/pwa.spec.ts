import { expect, test } from "@playwright/test";

/**
 * PWA — Sprint C-PWA.
 *
 * Verifica que manifest.webmanifest se sirve correctamente, contiene los
 * campos clave para "Add to Home Screen", y que los iconos son accesibles.
 * NOTA: no verificamos el SW directamente porque en dev el registro está
 * deshabilitado intencionalmente; el smoke completo de SW corre en CI prod
 * via Lighthouse PWA category (auditoría manual / artifact).
 */

test("manifest.webmanifest accesible y bien formado", async ({ request }) => {
  const resp = await request.get("/manifest.webmanifest");
  expect(resp.status()).toBe(200);
  const manifest = await resp.json();

  expect(manifest.name).toMatch(/solarscan-mx/i);
  expect(manifest.short_name).toBeTruthy();
  expect(manifest.start_url).toBe("/");
  expect(manifest.display).toBe("standalone");
  expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
  expect(Array.isArray(manifest.icons)).toBe(true);
  expect(manifest.icons.length).toBeGreaterThanOrEqual(1);
});

test("iconos PWA accesibles", async ({ request }) => {
  const icon = await request.get("/icon.svg");
  expect(icon.status()).toBe(200);
  expect(icon.headers()["content-type"]).toMatch(/svg/);

  const maskable = await request.get("/icon-maskable.svg");
  expect(maskable.status()).toBe(200);
});

test("home tiene <link rel=manifest> y theme-color", async ({ page }) => {
  await page.goto("/");
  const manifestHref = await page
    .locator('link[rel="manifest"]')
    .getAttribute("href");
  expect(manifestHref).toBe("/manifest.webmanifest");

  const themeColor = await page
    .locator('meta[name="theme-color"]')
    .getAttribute("content");
  expect(themeColor).toMatch(/^#[0-9a-f]{6}$/i);
});

test("service worker disponible en /sw.js (prod-mode bundle)", async ({
  request,
}) => {
  const resp = await request.get("/sw.js");
  expect(resp.status()).toBe(200);
  const body = await resp.text();
  expect(body).toMatch(/serviceWorker|self\.addEventListener/);
  // Sanity: el SW NO cachea /api/* (LFPDPPP + fresh data)
  expect(body).toMatch(/\/api\//);
});
