import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../../../../../catalog/ui/catalogStyles'
import { VariantCostScreen } from '../../../../../../../costing/ui/VariantCostScreen'

export default function VariantCostPage() {
  return (
    // Mesmo padrão das rotas de estoque e ficha técnica: Client Component que lê o endereço e a
    // página do histórico (`useParams`, `useSearchParams`) dentro de uma fronteira de Suspense.
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <VariantCostScreen />
    </Suspense>
  )
}
