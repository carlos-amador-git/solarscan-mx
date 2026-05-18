/**
 * /comparar — Sprint K2.
 *
 * Vista comparativa de 2 o 3 cálculos guardados. Recibe los IDs por query
 * string (`?ids=uuid1,uuid2,uuid3`) y dibuja una tabla lado a lado.
 *
 * Cliente porque lee localStorage para hidratar los SavedCalculation. La
 * navegación desde /mis-calculos pasa los IDs en URL para permitir compartir
 * el link (aunque el receptor no verá nada si no tiene los mismos cálculos
 * en su navegador — está documentado en el header).
 */
import { CompararPage } from "@/components/CompararPage";

export const dynamic = "force-dynamic";

export default function Page() {
  return <CompararPage />;
}
