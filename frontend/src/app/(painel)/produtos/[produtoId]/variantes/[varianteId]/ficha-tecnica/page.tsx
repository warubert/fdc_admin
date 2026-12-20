import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../../../../../catalog/ui/catalogStyles'
import { SpecificationScreen } from '../../../../../../../engineering/ui/SpecificationScreen'

export default function SpecificationPage() {
  return (
    // Mesmo padrão da rota de estoque: Client Component que lê o endereço e a página da lista
    // (`useParams`, `useSearchParams`) dentro de uma fronteira de Suspense.
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <SpecificationScreen />
    </Suspense>
  )
}
