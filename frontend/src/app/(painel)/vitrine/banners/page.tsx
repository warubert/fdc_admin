import { Suspense } from 'react'
import { BannersScreen } from '../../../../content/ui/BannersScreen'
import { Loading } from '../../../../shared/ui/ScreenStates'

export default function StoreBannersPage() {
  return (
    // `useSearchParams` (filtros e página no endereço) exige uma fronteira de Suspense.
    <Suspense fallback={<Loading />}>
      <BannersScreen />
    </Suspense>
  )
}
