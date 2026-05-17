import { useTranslations } from "next-intl";

import { EstimatorFormClient } from "@/components/EstimatorFormClient";
import { SiteNav } from "@/components/SiteNav";
import { TrustCard } from "@/components/TrustCard";

export default function Home() {
  const t = useTranslations("header");

  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <SiteNav current="home" />
        <header className="mb-12 max-w-3xl">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border bg-muted/40 px-3 py-1 font-[family-name:var(--font-mono)] text-xs uppercase tracking-widest text-muted-foreground">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              {t("tag")}
            </div>
          </div>
          <h1 className="text-5xl font-light tracking-tight lg:text-6xl">
            {t("title")}
            <span className="block font-bold">{t("titleEmphasis")}</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">
            {t("subtitle")}
          </p>
        </header>

        <TrustCard />

        <EstimatorFormClient />

        <footer className="mt-24 border-t pt-8 font-[family-name:var(--font-mono)] text-xs uppercase tracking-widest text-muted-foreground">
          {t("footer")}
        </footer>
      </div>
    </main>
  );
}
