import { Suspense } from 'react'
import { PagesScreen } from '../../../../content/ui/PagesScreen'
import { Loading } from '../../../../shared/ui/ScreenStates'

export default function StorePagesPage() {
  return (
    // `useSearchParams` (filtro e página no endereço) exige uma fronteira de Suspense.
    <Suspense fallback={<Loading />}>
      <PagesScreen />
    </Suspense>
  )
}
