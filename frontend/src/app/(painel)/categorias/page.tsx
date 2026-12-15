import { Suspense } from 'react'
import { CategoriesScreen } from '../../../catalog/ui/CategoriesScreen'

export default function CategoriesPage() {
  return (
    // `useSearchParams` (página no endereço) exige uma fronteira de Suspense na pré-renderização.
    <Suspense
      fallback={
        <p className="categories-message" role="status">
          Carregando…
        </p>
      }
    >
      <CategoriesScreen />
    </Suspense>
  )
}
