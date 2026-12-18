import { Suspense } from 'react'
import { CategoriesScreen } from '../../../catalog/ui/CategoriesScreen'
import { CATEGORIES_MESSAGE_CLASS } from '../../../catalog/ui/categoriesStyles'

export default function CategoriesPage() {
  return (
    // `useSearchParams` (página no endereço) exige uma fronteira de Suspense na pré-renderização.
    <Suspense
      fallback={
        <p className={CATEGORIES_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <CategoriesScreen />
    </Suspense>
  )
}
