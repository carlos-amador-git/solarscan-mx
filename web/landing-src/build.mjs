// Build de la landing estática de Solarscan.
// Transpila los .jsx (JSX -> React.createElement, runtime clásico con React global
// vía CDN UMD) concatenados EN ORDEN DE CARGA a un solo public/landing/app.js, y
// copia los assets servidos (copy.js, styles.css, videos, index.html).
//
// NO es una migración a Next: el código de la landing queda intacto, solo se
// transpila el JSX una vez para no enviar @babel/standalone al navegador.
//
// Uso:  node landing-src/build.mjs   (desde web/)

import { build } from "esbuild";
import { mkdir, copyFile, writeFile, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = dirname(fileURLToPath(import.meta.url));      // web/landing-src
const OUT = join(SRC, "..", "public", "landing");          // web/public/landing

// Orden EXACTO de carga del export original (Solarscan MX.html).
// tweaks-panel se incluye porque app.jsx usa useTweaks (paleta/idioma);
// el panel visible ya no se renderiza.
const ORDER = [
  "tweaks-panel.jsx",
  "components.jsx",
  "solar-extras.jsx",
  "sections-top.jsx",
  "sections-mid.jsx",
  "sections-extra.jsx",
  "sections-bot.jsx",
  "app.jsx",
];

await mkdir(OUT, { recursive: true });

// 1) Concatenar en orden y transpilar JSX -> JS (sin bundle: scope global intacto).
const concat = (
  await Promise.all(
    ORDER.map(async (f) => `// ===== ${f} =====\n` + (await readFile(join(SRC, f), "utf8")))
  )
).join("\n\n");

const result = await build({
  stdin: { contents: concat, loader: "jsx", resolveDir: SRC },
  bundle: false,           // transpile plano: top-level queda global como el export original
  write: false,
  target: "es2019",
  jsx: "transform",        // React.createElement (React global UMD)
  legalComments: "none",
});
await writeFile(join(OUT, "app.js"), result.outputFiles[0].text);

// 2) Copiar los assets de código/texto que sí cambian.
//    Los binarios estáticos (vendor/react*.min.js, videos/*.mp4) viven solo en
//    public/landing/ — están commiteados y no se regeneran aquí.
await copyFile(join(SRC, "copy.js"), join(OUT, "copy.js"));
await copyFile(join(SRC, "styles.css"), join(OUT, "styles.css"));
await copyFile(join(SRC, "index.html"), join(OUT, "index.html"));

console.log("landing build OK ->", OUT);
