/**
 * /mis-calculos — Sprint K1.
 *
 * Lista cards de cálculos guardados en localStorage. Permite:
 *  - Abrir un cálculo (`?restore=<id>` regresa a `/` y EstimatorForm hidrata).
 *  - Renombrar inline.
 *  - Eliminar con confirm() nativo (sin dialog porque es destructivo y queremos
 *    el behavior estándar del browser, sin chance de skip por hidratación).
 *  - Seleccionar 2-3 con checkbox para ir a /comparar.
 *
 * Wrapper en RSC -> client component porque listCalculations lee localStorage,
 * que no existe en SSR. El SiteNav es server-safe y se monta arriba.
 */
import { MisCalculosPage } from "@/components/MisCalculosPage";

export const dynamic = "force-dynamic";

export default function Page() {
  return <MisCalculosPage />;
}
