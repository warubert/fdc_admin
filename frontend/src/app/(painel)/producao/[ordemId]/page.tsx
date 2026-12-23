import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../../catalog/ui/catalogStyles'
import { OrderScreen } from '../../../../production/ui/OrderScreen'

export default function OrderPage() {
  return (
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <OrderScreen />
    </Suspense>
  )
}
