import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../../../catalog/ui/catalogStyles'
import { OutputsScreen } from '../../../../../production/ui/OutputsScreen'

export default function OutputsPage() {
  return (
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <OutputsScreen />
    </Suspense>
  )
}
