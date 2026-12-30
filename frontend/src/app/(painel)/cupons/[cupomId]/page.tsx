import { Suspense } from 'react'
import { CouponDetailScreen } from '../../../../promotions/ui/CouponDetailScreen'
import { Loading } from '../../../../shared/ui/ScreenStates'

export default function CouponDetailPage() {
  return (
    // A tela é um Client Component que lê o endereço (`useParams`), como as demais do painel.
    <Suspense fallback={<Loading />}>
      <CouponDetailScreen />
    </Suspense>
  )
}
