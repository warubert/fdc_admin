import { Suspense } from 'react'
import { BannerDetailScreen } from '../../../../../content/ui/BannerDetailScreen'
import { Loading } from '../../../../../shared/ui/ScreenStates'

export default function StoreBannerDetailPage() {
  return (
    // A tela é um Client Component que lê o endereço (`useParams`), como as demais do painel.
    <Suspense fallback={<Loading />}>
      <BannerDetailScreen />
    </Suspense>
  )
}
