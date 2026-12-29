import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../catalog/ui/catalogStyles'
import { SalesMetricsScreen } from '../../../salesMetrics/ui/SalesMetricsScreen'

export default function SalesMetricsPage() {
  return (
    // `useSearchParams` (período no endereço) exige uma fronteira de Suspense na
    // pré-renderização.
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <SalesMetricsScreen />
    </Suspense>
  )
}
