import { NextIntlClientProvider } from "next-intl";

import esMessages from "../../messages/es.json";

/**
 * Wrapper para tests Vitest — provee NextIntlClientProvider con mensajes ES.
 * Usar en `render(<Component />, { wrapper: I18nWrapper })`.
 */
export function I18nWrapper({ children }: { children: React.ReactNode }) {
  return (
    <NextIntlClientProvider locale="es" messages={esMessages}>
      {children}
    </NextIntlClientProvider>
  );
}
