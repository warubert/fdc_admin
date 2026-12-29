import { Suspense } from 'react'
import { PageDetailScreen } from '../../../../../content/ui/PageDetailScreen'
import { Loading } from '../../../../../shared/ui/ScreenStates'

export default function StorePageDetailPage() {
  return (
    // A tela é um Client Component que lê o endereço (`useParams`), como as demais do painel.
    <Suspense fallback={<Loading />}>
      <PageDetailScreen />
    </Suspense>
  )
}
