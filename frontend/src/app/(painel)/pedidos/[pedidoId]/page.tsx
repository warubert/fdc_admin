import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../../catalog/ui/catalogStyles'
import { OrderDetailScreen } from '../../../../orders/ui/OrderDetailScreen'

export default function OrderPage() {
  return (
    // A tela é um Client Component que lê o endereço (`useParams`), como as demais do painel.
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <OrderDetailScreen />
    </Suspense>
  )
}
