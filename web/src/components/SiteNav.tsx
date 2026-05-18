import Link from "next/link";
import { useTranslations } from "next-intl";

import { LanguageToggle } from "@/components/LanguageToggle";

/**
 * Navegación compartida entre páginas. Sprint F5.
 *
 * Decisión: nav minimalista en una sola línea con 3 enlaces (Home,
 * Evaluación experto, API docs) + LanguageToggle. Sin logo grande
 * porque la home ya tiene el title hero — el header con badge
 * "pre-alpha" cumple ese rol cuando estás en `/`. En `/evaluacion`
 * y `/api` esta nav es el único hilo de regreso a casa.
 *
 * Touch targets: cada enlace tiene `min-h-11` (44px) en mobile, h-9
 * en desktop, alineado al estándar shadcn/ui Button size=lg.
 */
export function SiteNav({
  current,
}: {
  current: "home" | "evaluacion" | "api" | "mis-calculos" | "comparar";
}) {
  const t = useTranslations("siteNav");
  type NavKey = "home" | "evaluacion" | "api" | "mis-calculos";
  const items: Array<{ key: NavKey; href: string; label: string }> = [
    { key: "home", href: "/", label: t("home") },
    { key: "mis-calculos", href: "/mis-calculos", label: t("misCalculos") },
    { key: "evaluacion", href: "/evaluacion", label: t("evaluacion") },
    { key: "api", href: "/api", label: t("api") },
  ];
  return (
    <nav
      aria-label={t("ariaLabel")}
      className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b pb-4 font-[family-name:var(--font-mono)] text-xs uppercase tracking-widest text-muted-foreground"
    >
      <ul className="flex flex-wrap items-center gap-1">
        {items.map((it) => {
          const active = it.key === current;
          return (
            <li key={it.key}>
              <Link
                href={it.href}
                aria-current={active ? "page" : undefined}
                prefetch={false}
                className={
                  "inline-flex min-h-11 items-center rounded-md px-3 py-2 transition-colors md:min-h-9 " +
                  (active
                    ? "bg-muted text-foreground"
                    : "hover:bg-muted hover:text-foreground")
                }
              >
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
      <LanguageToggle />
    </nav>
  );
}
