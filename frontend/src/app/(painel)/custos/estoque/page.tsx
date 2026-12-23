import { Suspense } from 'react'
import { StockValuationScreen } from '../../../../valuation/ui/StockValuationScreen'
import { CATALOG_MESSAGE_CLASS } from '../../../../catalog/ui/catalogStyles'

export default function StockValuationPage() {
  return (
    // `useSearchParams` (página e filtro no endereço) exige uma fronteira de Suspense na
    // pré-renderização.
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <StockValuationScreen />
    </Suspense>
  )
}
