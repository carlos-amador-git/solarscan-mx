import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import "./globals.css";

const display = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["300", "500", "700"],
});

const mono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

const META = {
  es: {
    title: "solarscan-mx — Estimador solar para techos en México",
    description:
      "Calcula la generación PV anual y el ahorro CFE de un sistema fotovoltaico en cualquier punto de México. Modelo PVWatts (NREL) + datos PVGIS.",
  },
  en: {
    title: "solarscan-mx — Solar potential estimator for Mexican rooftops",
    description:
      "Estimate annual PV generation and CFE bill savings for a solar system anywhere in Mexico. PVWatts (NREL) model + PVGIS weather data.",
  },
} as const;

export const viewport: Viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as keyof typeof META;
  const m = META[locale] ?? META.es;
  // Sprint H pre-fix (2026-05-17): Gemini cross-audit diagnosticó React #418
  // como colisión entre <head> JSX manual + generateMetadata + React 19 hoisting.
  // Se consolida TODA la metadata aquí — Next.js 15 inyecta correctamente en
  // <head> incluso para rutas dinámicas con cookies-based locale.
  return {
    title: m.title,
    description: m.description,
    manifest: "/manifest.webmanifest",
    icons: { icon: "/icon.svg" },
    appleWebApp: { capable: true, statusBarStyle: "default", title: "solarscan-mx" },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale}>
      <body
        className={`${display.variable} ${mono.variable} font-[family-name:var(--font-display)] antialiased`}
      >
        <NextIntlClientProvider locale={locale} messages={messages}>
          {children}
        </NextIntlClientProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
