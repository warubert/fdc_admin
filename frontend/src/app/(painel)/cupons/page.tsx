import { Suspense } from 'react'
import { CouponsScreen } from '../../../promotions/ui/CouponsScreen'
import { Loading } from '../../../shared/ui/ScreenStates'

export default function CouponsPage() {
  return (
    // `useSearchParams` (filtro e página no endereço) exige uma fronteira de Suspense.
    <Suspense fallback={<Loading />}>
      <CouponsScreen />
    </Suspense>
  )
}
