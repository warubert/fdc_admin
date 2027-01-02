import { Suspense } from 'react'
import { OverviewScreen } from '../../salesMetrics/ui/OverviewScreen'
import { Loading } from '../../shared/ui/ScreenStates'

export default function OverviewPage() {
  return (
    // `useSearchParams` (período no endereço) exige uma fronteira de Suspense na
    // pré-renderização.
    <Suspense fallback={<Loading />}>
      <OverviewScreen />
    </Suspense>
  )
}
