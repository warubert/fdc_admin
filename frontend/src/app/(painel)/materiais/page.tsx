import { Suspense } from 'react'
import { MaterialsScreen } from '../../../materials/ui/MaterialsScreen'
import { MATERIAL_MESSAGE_CLASS } from '../../../materials/ui/materialsStyles'

export default function MaterialsPage() {
  return (
    // `useSearchParams` (página e filtro no endereço) exige uma fronteira de Suspense na
    // pré-renderização.
    <Suspense
      fallback={
        <p className={MATERIAL_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <MaterialsScreen />
    </Suspense>
  )
}
