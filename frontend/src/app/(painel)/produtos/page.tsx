import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../catalog/ui/catalogStyles'
import { ProductsScreen } from '../../../catalog/ui/ProductsScreen'

export default function ProductsPage() {
  return (
    // `useSearchParams` (página e filtro no endereço) exige uma fronteira de Suspense na
    // pré-renderização.
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <ProductsScreen />
    </Suspense>
  )
}
