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

export const viewport: Viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
};

/**
 * Sprint H7-fix: metadata estática para asegurar emisión en <head> SSR.
 *
 * Antes era `generateMetadata()` async resolviendo el locale del cookie
 * y eligiendo ES/EN. Next.js 15 stream-emite la metadata de funciones
 * async al final del body para UAs no-bot — Lighthouse no la encuentra
 * en <head> y baja a11y/seo (95/91 en CI).
 *
 * Solución: metadata estática por default en ES (>90% del tráfico MX).
 * Usuarios EN siguen viendo título ES (acceptable; el cambio real de
 * idioma del contenido lo hace next-intl en runtime).
 */
export const metadata: Metadata = {
  title: "solarscan-mx — Estimador solar para techos en México",
  description:
    "Calcula la generación PV anual y el ahorro CFE de un sistema fotovoltaico en cualquier punto de México. Modelo PVWatts (NREL) + datos PVGIS.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg" },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "solarscan-mx" },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale}>
      <head>
        {/* Sprint H7-fix: meta description en head sincrónico.
            React 19 también hoistaría desde body, pero Next.js 15
            stream-emite la metadata de la API hasta el final del
            body para UAs no-bot — Lighthouse pierde el meta y SEO
            baja a 91. Ponerlo aquí garantiza emisión SSR temprana. */}
        <meta
          name="description"
          content="Calcula la generación PV anual y el ahorro CFE de un sistema fotovoltaico en cualquier punto de México. Modelo PVWatts (NREL) + datos PVGIS."
        />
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
