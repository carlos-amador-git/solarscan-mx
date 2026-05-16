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
  // NOTA: description, manifest, e icon van en el <head> explícito del JSX
  // (ver RootLayout abajo) porque Next.js 15 con rutas dinámicas streamea
  // estos meta al final del <body>, y Lighthouse SEO los necesita en <head>.
  // Aquí dejamos solo title (React 19 hoist confiable) + apple-web-app.
  return {
    title: m.title,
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
  const m = META[locale as keyof typeof META] ?? META.es;

  return (
    <html lang={locale}>
      <head>
        <meta name="description" content={m.description} />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
      </head>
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
