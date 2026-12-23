import { Suspense } from 'react'
import { OrderCostReportScreen } from '../../../../../costing/ui/OrderCostReportScreen'
import { COSTING_MESSAGE_CLASS } from '../../../../../costing/ui/costingStyles'

export default function OrderCostReportPage() {
  return (
    // `useSearchParams` (período e página no endereço) exige uma fronteira de Suspense.
    <Suspense
      fallback={
        <p className={COSTING_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <OrderCostReportScreen />
    </Suspense>
  )
}
