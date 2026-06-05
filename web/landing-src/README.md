# landing-src — fuente de la landing estática de Solarscan

Landing de marketing (con videos hero) que se sirve en `/`. **No es Next.js**: es el
export original (React 18 UMD + JSX) servido como sitio estático, con el JSX
pre-compilado para no enviar `@babel/standalone` al navegador.

El estimador map-first vive en `/estimar` (app Next normal). El rewrite que hace que
`/` sirva esta landing está en `web/next.config.ts` (`rewrites.beforeFiles`).

## Estructura

`landing-src/` (fuente editable):
- `*.jsx`, `copy.js`, `styles.css` — código fuente (idéntico al export).
- `index.html` — HTML de producción (rutas absolutas `/landing/...`, sin Babel).
- `build.mjs` — transpila los `.jsx` (en orden de carga) a `public/landing/app.js`
  y copia `copy.js`, `styles.css`, `index.html` a `public/landing/`.

`public/landing/` (artefacto servido, commiteado):
- `app.js` (compilado), `copy.js`, `styles.css`, `index.html`.
- `videos/hero-{1,2,3}.mp4` — videos del hero (binarios estáticos).
- `vendor/react*.min.js` — React 18.3.1 auto-hospedado (sin CDN externo).

Los binarios (`videos/`, `vendor/`) viven **solo** en `public/landing/` para no
duplicar ~7 MB; `build.mjs` no los toca.

## Regenerar el artefacto servido

```bash
cd web
node landing-src/build.mjs   # -> escribe web/public/landing/*
```

Lo de `public/landing/` está commiteado: el deploy (Vercel) solo sirve estáticos,
no corre este build. Re-córrelo solo si editas algo en `landing-src/`.

## CTAs

Los CTAs "calcular/estimar" (Hero y sección Calc) apuntan a `/estimar`. Los de
"Cotizar/Planes/contacto" siguen siendo captura de lead (scroll al formulario).

## Notas / pendientes de copy

- El demo Calc usa "código postal" como input de teaser; el cálculo real (`/estimar`)
  usa coordenadas + búsqueda de municipio. Está honestamente etiquetado como demo.
- Claim "8 segundos" y paridad de textos EN/ES quedan para una pasada de copy posterior.
