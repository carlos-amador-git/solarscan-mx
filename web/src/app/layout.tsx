import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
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

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as keyof typeof META;
  const m = META[locale] ?? META.es;
  return { title: m.title, description: m.description };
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
      </head>
      <body
        className={`${display.variable} ${mono.variable} font-[family-name:var(--font-display)] antialiased`}
      >
        <NextIntlClientProvider locale={locale} messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
