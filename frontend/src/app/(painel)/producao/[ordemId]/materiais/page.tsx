import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../../../catalog/ui/catalogStyles'
import { MaterialUsageScreen } from '../../../../../production/ui/MaterialUsageScreen'

export default function MaterialUsagePage() {
  return (
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <MaterialUsageScreen />
    </Suspense>
  )
}
