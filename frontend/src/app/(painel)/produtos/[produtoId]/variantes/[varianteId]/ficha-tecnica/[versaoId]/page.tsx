import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../../../../../../catalog/ui/catalogStyles'
import { SpecificationVersionScreen } from '../../../../../../../../engineering/ui/SpecificationVersionScreen'

export default function SpecificationVersionPage() {
  return (
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <SpecificationVersionScreen />
    </Suspense>
  )
}
