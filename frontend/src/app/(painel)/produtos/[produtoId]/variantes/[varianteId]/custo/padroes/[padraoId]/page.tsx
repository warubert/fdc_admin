import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../../../../../../../catalog/ui/catalogStyles'
import { StandardCostScreen } from '../../../../../../../../../costing/ui/StandardCostScreen'

export default function StandardCostPage() {
  return (
    // Client Component que lê o endereço (`useParams`) dentro de uma fronteira de Suspense, como
    // as demais rotas da variante.
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <StandardCostScreen />
    </Suspense>
  )
}
