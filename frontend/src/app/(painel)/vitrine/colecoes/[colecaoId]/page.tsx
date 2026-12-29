import { Suspense } from 'react'
import { Loading } from '../../../../../shared/ui/ScreenStates'
import { CollectionDetailScreen } from '../../../../../storefront/ui/CollectionDetailScreen'

export default function StoreCollectionDetailPage() {
  return (
    // A tela é um Client Component que lê o endereço (`useParams`), como as demais do painel.
    <Suspense fallback={<Loading />}>
      <CollectionDetailScreen />
    </Suspense>
  )
}
