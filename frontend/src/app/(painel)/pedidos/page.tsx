import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../catalog/ui/catalogStyles'
import { OrdersScreen } from '../../../orders/ui/OrdersScreen'

export default function OrdersPage() {
  return (
    // `useSearchParams` (filtros e página no endereço) exige uma fronteira de Suspense na
    // pré-renderização.
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <OrdersScreen />
    </Suspense>
  )
}
