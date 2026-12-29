import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../catalog/ui/catalogStyles'
import { PublishedProductsScreen } from '../../../storefront/ui/PublishedProductsScreen'

export default function StorefrontPage() {
  return (
    // `useSearchParams` (página no endereço) exige uma fronteira de Suspense na
    // pré-renderização.
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <PublishedProductsScreen />
    </Suspense>
  )
}
