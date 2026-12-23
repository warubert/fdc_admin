import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../catalog/ui/catalogStyles'
import { OrdersScreen } from '../../../production/ui/OrdersScreen'

export default function OrdersPage() {
  return (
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
