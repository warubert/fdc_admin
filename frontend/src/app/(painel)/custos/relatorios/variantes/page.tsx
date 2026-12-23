import { Suspense } from 'react'
import { COSTING_MESSAGE_CLASS } from '../../../../../costing/ui/costingStyles'
import { VariantCostReportScreen } from '../../../../../costing/ui/VariantCostReportScreen'

export default function VariantCostReportPage() {
  return (
    // `useSearchParams` (período e página no endereço) exige uma fronteira de Suspense.
    <Suspense
      fallback={
        <p className={COSTING_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <VariantCostReportScreen />
    </Suspense>
  )
}
