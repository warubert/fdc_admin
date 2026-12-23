import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../../catalog/ui/catalogStyles'
import { OutputReportScreen } from '../../../../production/ui/OutputReportScreen'

export default function OutputReportPage() {
  return (
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <OutputReportScreen />
    </Suspense>
  )
}
