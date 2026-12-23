import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../../../catalog/ui/catalogStyles'
import { RecordsScreen } from '../../../../../production/ui/RecordsScreen'

export default function RecordsPage() {
  return (
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <RecordsScreen />
    </Suspense>
  )
}
