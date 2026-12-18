import { Suspense } from 'react'
import { MaterialCategoriesScreen } from '../../../../materials/ui/MaterialCategoriesScreen'
import { MATERIAL_MESSAGE_CLASS } from '../../../../materials/ui/materialsStyles'

export default function MaterialCategoriesPage() {
  return (
    // `useSearchParams` (página no endereço) exige uma fronteira de Suspense na pré-renderização.
    <Suspense
      fallback={
        <p className={MATERIAL_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <MaterialCategoriesScreen />
    </Suspense>
  )
}
