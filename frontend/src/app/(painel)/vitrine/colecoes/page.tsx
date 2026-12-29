import { Suspense } from 'react'
import { Loading } from '../../../../shared/ui/ScreenStates'
import { CollectionsScreen } from '../../../../storefront/ui/CollectionsScreen'

export default function StoreCollectionsPage() {
  return (
    // `useSearchParams` (filtro e página no endereço) exige uma fronteira de Suspense.
    <Suspense fallback={<Loading />}>
      <CollectionsScreen />
    </Suspense>
  )
}
