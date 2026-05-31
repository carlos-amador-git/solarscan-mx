/**
 * /api — Sprint B4.
 *
 * Página pública de documentación de la API. Hecha en RSC puro (sin
 * client component) porque todo es estático: ejemplos en curl, JS y
 * Python. El usuario puede copiar/pegar y empezar a integrar.
 *
 * Para Swagger interactivo redirigimos al endpoint /docs de FastAPI
 * (auto-generado por el backend, ya disponible).
 */
import { Code, ExternalLink, FileCheck, FolderGit2 } from "lucide-react";
import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { API_BASE, PRIVACY_NOTICE_URL, REPO_URL, SWAGGER_DOCS_URL } from "@/lib/constants";

// URL pública para los ejemplos curl/JS/Python. Si no se configura
// `NEXT_PUBLIC_PUBLIC_API_BASE` (la URL externa, no la local del backend),
// caemos al API_BASE de runtime. El operador debe definirla en prod para
// que los ejemplos copy-paste sirvan a usuarios externos.
const PUBLIC_API_BASE_FOR_DOCS =
  process.env.NEXT_PUBLIC_PUBLIC_API_BASE ?? API_BASE;

type Endpoint = {
  method: "GET" | "POST";
  path: string;
  summary: string;
  body?: Record<string, unknown>;
  curl: string;
  js: string;
  python: string;
};

const ENDPOINTS: Endpoint[] = [
  {
    method: "POST",
    path: "/estimate",
    summary:
      "Estima generación PV anual, paneles, inversión y opcionalmente NPV/IRR para un punto en México.",
    body: {
      lat: 19.62,
      lon: -99.32,
      capacity_kw: 5.0,
      tilt_deg: 20,
      azimuth_deg: 180,
      annual_consumption_kwh: 7000,
      tariff_category: "1",
      financial: {},
    },
    curl: `curl -X POST ${PUBLIC_API_BASE_FOR_DOCS}/estimate \\
  -H "Content-Type: application/json" \\
  -d '{"lat":19.62,"lon":-99.32,"capacity_kw":5.0,"tilt_deg":20,"azimuth_deg":180,"annual_consumption_kwh":7000,"tariff_category":"1"}'`,
    js: `const res = await fetch("${PUBLIC_API_BASE_FOR_DOCS}/estimate", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    lat: 19.62,
    lon: -99.32,
    capacity_kw: 5.0,
    tilt_deg: 20,
    azimuth_deg: 180,
    annual_consumption_kwh: 7000,
    tariff_category: "1",
  }),
});
const data = await res.json();
console.log(data.pv.annual_kwh, data.payback);`,
    python: `import requests

r = requests.post(
    "${PUBLIC_API_BASE_FOR_DOCS}/estimate",
    json={
        "lat": 19.62,
        "lon": -99.32,
        "capacity_kw": 5.0,
        "tilt_deg": 20,
        "azimuth_deg": 180,
        "annual_consumption_kwh": 7000,
        "tariff_category": "1",
        "financial": {},  # activa NPV/IRR con defaults
    },
    timeout=30,
)
r.raise_for_status()
data = r.json()
print(data["pv"]["annual_kwh"], data["financial"]["npv_mxn"])`,
  },
  {
    method: "POST",
    path: "/detect",
    summary:
      "Detecta techos en un bounding box vía OSM. Devuelve polígonos, área total y área aprovechable (≥50 m²).",
    body: {
      bbox: { south: 19.61, west: -99.33, north: 19.63, east: -99.31 },
    },
    curl: `curl -X POST ${PUBLIC_API_BASE_FOR_DOCS}/detect \\
  -H "Content-Type: application/json" \\
  -d '{"bbox":{"south":19.61,"west":-99.33,"north":19.63,"east":-99.31}}'`,
    js: `const res = await fetch("${PUBLIC_API_BASE_FOR_DOCS}/detect", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    bbox: { south: 19.61, west: -99.33, north: 19.63, east: -99.31 },
  }),
});
const { polygons, usable_area_m2 } = await res.json();`,
    python: `import requests

r = requests.post(
    "${PUBLIC_API_BASE_FOR_DOCS}/detect",
    json={"bbox": {"south": 19.61, "west": -99.33, "north": 19.63, "east": -99.31}},
    timeout=30,
)
data = r.json()
print(f"{len(data['polygons'])} polígonos · {data['usable_area_m2']} m² aprovechables")`,
  },
  {
    method: "POST",
    path: "/ingest/cfe-manual",
    summary:
      "Convierte captura manual de bimestres CFE en `CFEReceiptExtraction` listo para alimentar /estimate.",
    body: {
      tariff_category: "1",
      state: "Estado de México",
      municipality: "Nicolás Romero",
      periods: [
        { period_label: "MAR 2026", year: 2026, month_end: 3, kwh: 250 },
        { period_label: "ENE 2026", year: 2026, month_end: 1, kwh: 280 },
      ],
    },
    curl: `curl -X POST ${PUBLIC_API_BASE_FOR_DOCS}/ingest/cfe-manual \\
  -H "Content-Type: application/json" \\
  -d '{"tariff_category":"1","periods":[{"period_label":"MAR 2026","year":2026,"month_end":3,"kwh":250}]}'`,
    js: `const res = await fetch("${PUBLIC_API_BASE_FOR_DOCS}/ingest/cfe-manual", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    tariff_category: "1",
    periods: [
      { period_label: "MAR 2026", year: 2026, month_end: 3, kwh: 250 },
    ],
  }),
});
const extraction = await res.json();`,
    python: `import requests

r = requests.post(
    "${PUBLIC_API_BASE_FOR_DOCS}/ingest/cfe-manual",
    json={
        "tariff_category": "1",
        "periods": [
            {"period_label": "MAR 2026", "year": 2026, "month_end": 3, "kwh": 250},
        ],
    },
    timeout=10,
)
data = r.json()
print(data["estimated_annual_kwh"], data["estimated_annual_kwh_confidence"])`,
  },
];

export default function ApiDocsPage() {
  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto max-w-4xl px-6 py-16 lg:py-24">
        <SiteNav current="api" />

        <header className="mt-6 mb-12">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border bg-emerald-50 px-3 py-1 font-[family-name:var(--font-mono)] text-xs uppercase tracking-widest text-emerald-900">
            <Code aria-hidden={true} className="size-3.5" />
            API pública · sin auth · sin rate limit declarado (MVP)
          </div>
          <h1 className="text-4xl font-light tracking-tight lg:text-5xl">
            API pública de
            <span className="block font-bold">solarscan-mx</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
            Integra estimaciones solares en tu sitio sin pagar Aurora Solar.
            FastAPI con OpenAPI auto-docs, sin claves de pago, sin tracking.
          </p>
        </header>

        <section className="mb-12 grid gap-4 sm:grid-cols-3">
          <a
            href={SWAGGER_DOCS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-md border bg-emerald-50/30 p-4 transition hover:bg-emerald-50"
          >
            <FileCheck aria-hidden={true} className="mb-2 size-5 text-emerald-700" />
            <div className="font-medium">OpenAPI interactivo</div>
            <p className="text-xs text-muted-foreground">
              Swagger UI con cada endpoint. Prueba en vivo.
            </p>
            <span className="mt-2 inline-flex items-center gap-1 text-xs text-emerald-800">
              Abrir /docs <ExternalLink className="size-3" aria-hidden={true} />
            </span>
          </a>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-md border bg-emerald-50/30 p-4 transition hover:bg-emerald-50"
          >
            <FolderGit2 aria-hidden={true} className="mb-2 size-5 text-emerald-700" />
            <div className="font-medium">Código fuente</div>
            <p className="text-xs text-muted-foreground">
              Apache 2.0. Audita cada cálculo en el repo.
            </p>
            <span className="mt-2 inline-flex items-center gap-1 text-xs text-emerald-800">
              Ver en GitHub <ExternalLink className="size-3" aria-hidden={true} />
            </span>
          </a>
          <a
            href={PRIVACY_NOTICE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-md border bg-emerald-50/30 p-4 transition hover:bg-emerald-50"
          >
            <FileCheck aria-hidden={true} className="mb-2 size-5 text-emerald-700" />
            <div className="font-medium">Aviso de Privacidad</div>
            <p className="text-xs text-muted-foreground">
              LFPDPPP. Política de retención y forwarding.
            </p>
            <span className="mt-2 inline-flex items-center gap-1 text-xs text-emerald-800">
              Leer política
            </span>
          </a>
        </section>

        <section className="space-y-12">
          {ENDPOINTS.map((ep) => (
            <article key={ep.path} className="space-y-4">
              <header className="space-y-1">
                <div className="flex items-center gap-3">
                  <span className="rounded-md bg-emerald-700 px-2 py-0.5 font-[family-name:var(--font-mono)] text-xs font-bold uppercase text-white">
                    {ep.method}
                  </span>
                  <h2 className="font-[family-name:var(--font-mono)] text-lg">
                    {ep.path}
                  </h2>
                </div>
                <p className="text-sm text-muted-foreground">{ep.summary}</p>
              </header>

              <details className="rounded-md bg-muted/30 p-4">
                <summary className="cursor-pointer text-sm font-medium">
                  Ejemplo curl
                </summary>
                <div className="relative">
                  <CopyButton
                    text={ep.curl}
                    className="absolute right-2 top-5 z-10"
                  />
                  <pre className="mt-3 overflow-x-auto rounded bg-muted p-3 font-[family-name:var(--font-mono)] text-xs">
                    {ep.curl}
                  </pre>
                </div>
              </details>

              <details className="rounded-md bg-muted/30 p-4">
                <summary className="cursor-pointer text-sm font-medium">
                  Ejemplo JavaScript (fetch)
                </summary>
                <div className="relative">
                  <CopyButton
                    text={ep.js}
                    className="absolute right-2 top-5 z-10"
                  />
                  <pre className="mt-3 overflow-x-auto rounded bg-muted p-3 font-[family-name:var(--font-mono)] text-xs">
                    {ep.js}
                  </pre>
                </div>
              </details>

              <details className="rounded-md bg-muted/30 p-4">
                <summary className="cursor-pointer text-sm font-medium">
                  Ejemplo Python (requests)
                </summary>
                <div className="relative">
                  <CopyButton
                    text={ep.python}
                    className="absolute right-2 top-5 z-10"
                  />
                  <pre className="mt-3 overflow-x-auto rounded bg-muted p-3 font-[family-name:var(--font-mono)] text-xs">
                    {ep.python}
                  </pre>
                </div>
              </details>
            </article>
          ))}
        </section>

        <section className="mt-16 rounded-md border bg-muted/30 p-6">
          <h2 className="mb-3 font-medium">Términos y reglas de uso</h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>
              <strong className="text-foreground">Licencia:</strong> Apache 2.0 — uso libre comercial y no comercial, incluido fork.
            </li>
            <li>
              <strong className="text-foreground">Sin auth:</strong> el MVP no requiere API key. Si abusas del rate, llamamos a tu mamá.
            </li>
            <li>
              <strong className="text-foreground">Sin tracking:</strong> no usamos cookies, analytics ni telemetría en /estimate.
            </li>
            <li>
              <strong className="text-foreground">Disclaimer del motor PV:</strong> nuestro pipeline tiene sesgo +13 a +33% vs PVGIS server-side. Documentado en {" "}
              <Link href="/" prefetch={false} className="underline">la home</Link>.
            </li>
          </ul>
        </section>

        <SiteFooter />
      </div>
    </main>
  );
}
