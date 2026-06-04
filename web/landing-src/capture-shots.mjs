// Captura screenshots REALES de la app (/estimar) para el showcase de la landing.
// Usa CDP Page.captureScreenshot (toma el frame actual sin esperar "stability",
// que cuelga con Leaflet/backdrop-blur) y escribe a public/landing/shots/.
//
// Uso:  node landing-src/capture-shots.mjs <BASE_URL_con_share_token>
// Ej:   node landing-src/capture-shots.mjs "https://solarscan-xxx.vercel.app/?_vercel_share=TOKEN"

import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "landing", "shots");
const base = process.argv[2];
if (!base) { console.error("Falta BASE_URL con share token"); process.exit(1); }
const origin = new URL(base).origin;
const shareQuery = new URL(base).search; // ?_vercel_share=...

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);

async function shot(name) {
  // mata transiciones/anim/blur que entorpecen el frame, deja asentar tiles
  await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}" }).catch(() => {});
  await page.waitForTimeout(2500);
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  const p = join(OUT, name);
  writeFileSync(p, Buffer.from(data, "base64"));
  console.log("OK", name, Math.round(Buffer.from(data, "base64").length / 1024), "KB");
}

// 1) Pone la cookie de acceso (share) y entra a /estimar
await page.goto(base, { waitUntil: "domcontentloaded" });
await page.goto(origin + "/estimar" + shareQuery, { waitUntil: "networkidle", timeout: 45000 }).catch(() => {});
await page.waitForSelector(".leaflet-container", { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(3500); // tiles
await shot("estimar-map.png");

// 2) Corre un cálculo -> panel de resultado real
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll("button")).find((x) => /estimar generaci/i.test(x.textContent || "") && x.offsetParent !== null && !x.disabled);
  if (b) { b.scrollIntoView({ block: "center" }); b.click(); }
});
await page.waitForFunction(() => /GENERACI[ÓO]N ANUAL/i.test(document.body.innerText), { timeout: 45000 }).catch(() => {});
await page.waitForTimeout(2500);
await shot("estimar-result.png");

// 3) Pestaña "Financiera" del resultado -> payback / ahorro real
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll("button")).find((x) => /^financiera$/i.test((x.textContent || "").trim()) && x.offsetParent !== null);
  if (b) b.click();
});
await page.waitForTimeout(2000);
await shot("estimar-financial.png");

await browser.close();
console.log("done ->", OUT);
