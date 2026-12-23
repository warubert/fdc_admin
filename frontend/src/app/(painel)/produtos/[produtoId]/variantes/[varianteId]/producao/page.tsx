import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../../../../../catalog/ui/catalogStyles'
import { VariantOrdersScreen } from '../../../../../../../production/ui/VariantOrdersScreen'

export default function VariantOrdersPage() {
  return (
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <VariantOrdersScreen />
    </Suspense>
  )
}
