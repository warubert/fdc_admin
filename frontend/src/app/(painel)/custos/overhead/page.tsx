import { Suspense } from 'react'
import { COSTING_MESSAGE_CLASS } from '../../../../costing/ui/costingStyles'
import { OverheadScreen } from '../../../../costing/ui/OverheadScreen'

export default function OverheadPage() {
  return (
    // `useSearchParams` (página no endereço) exige uma fronteira de Suspense na pré-renderização.
    <Suspense
      fallback={
        <p className={COSTING_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <OverheadScreen />
    </Suspense>
  )
}
