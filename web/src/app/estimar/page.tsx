import { useTranslations } from "next-intl";

import { MapFirstShell } from "@/components/MapFirstShell";

export default function Home() {
  // El footer i18n se preserva como fila al final del shell.
  const t = useTranslations("header");

  return (
    <>
      <MapFirstShell />
      <footer className="relative z-10 border-t border-border/40 bg-background/80 px-6 py-6 font-[family-name:var(--font-mono)] text-center text-xs uppercase tracking-widest text-muted-foreground backdrop-blur">
        {t("footer")}
      </footer>
    </>
  );
}
