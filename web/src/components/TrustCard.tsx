/**
 * TrustCard — Sprint A2.
 *
 * Comunicación visible de los 3 ejes del distintivo de solarscan-mx:
 *   1. Open source (código auditable)
 *   2. Fuentes oficiales (CRE A/064/2018, PVGIS, NREL pvlib)
 *   3. API pública (FastAPI con OpenAPI auto-docs)
 *
 * Diseño: 3 columnas en desktop, stack en mobile. Iconos lucide-react
 * (sin emojis, según design-standards). Tipografía consistente con la
 * card de resultados. Color neutro emerald-50/border-emerald-100 para no
 * competir con la card de acción primaria del estimador.
 */
import { Code, FileCheck, FolderGit2 } from "lucide-react";
import { REPO_URL } from "@/lib/constants";

type Pillar = {
  Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  body: string;
  href: string;
  cta: string;
};

const PILLARS: Pillar[] = [
  {
    Icon: FolderGit2,
    title: "Código abierto",
    body: "Cada cálculo es auditable. Stack 100% open source (pvlib NREL, PVGIS, OSMnx).",
    href: REPO_URL,
    cta: "Ver repositorio",
  },
  {
    Icon: FileCheck,
    title: "Fuentes oficiales",
    body: "Tarifas CFE del Acuerdo CRE A/064/2018 (DOF). Cada fila del dataset cita su fuente.",
    href: "/api",
    cta: "Ver dataset",
  },
  {
    Icon: Code,
    title: "API pública",
    body: "Integra estimaciones en tu sitio sin pagar Aurora Solar. FastAPI + OpenAPI auto-docs.",
    href: "/api",
    cta: "Documentación",
  },
];

export function TrustCard() {
  return (
    <section
      aria-labelledby="trust-heading"
      className="mb-12 rounded-lg border border-emerald-100 bg-emerald-50/40 p-6"
    >
      <h2
        id="trust-heading"
        className="mb-1 font-[family-name:var(--font-mono)] text-xs uppercase tracking-widest text-emerald-900"
      >
        Por qué confiar en este estimador
      </h2>
      <p className="mb-6 max-w-2xl text-sm text-emerald-900">
        Tres compromisos verificables que nos diferencian del resto de calculadoras
        solares en México.
      </p>
      <div className="grid gap-6 sm:grid-cols-3">
        {PILLARS.map(({ Icon, title, body, href, cta }) => (
          <div key={title} className="space-y-2">
            <Icon
              aria-hidden={true}
              className="size-6 text-emerald-700"
            />
            <h3 className="font-medium text-foreground">{title}</h3>
            <p className="text-sm text-muted-foreground">{body}</p>
            <a
              href={href}
              className="inline-block text-xs font-medium uppercase tracking-widest text-emerald-800 underline-offset-4 hover:underline focus:underline focus:outline-none"
              {...(href.startsWith("http") && {
                target: "_blank",
                rel: "noopener noreferrer",
              })}
            >
              {cta} →
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}
