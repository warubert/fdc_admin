import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../../../catalog/ui/catalogStyles'
import { OrderCostScreen } from '../../../../../costing/ui/OrderCostScreen'

export default function OrderCostPage() {
  return (
    // `useSearchParams` (contexto da variante) exige uma fronteira de Suspense.
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <OrderCostScreen />
    </Suspense>
  )
}
