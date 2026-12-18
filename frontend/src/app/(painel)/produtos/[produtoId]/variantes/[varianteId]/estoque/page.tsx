import { Suspense } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../../../../../../catalog/ui/catalogStyles'
import { VariantStockScreen } from '../../../../../../../inventory/ui/VariantStockScreen'

export default function VariantStockPage() {
  return (
    // Mesmo padrão das demais rotas do painel: a tela é um Client Component que lê o endereço
    // (`useParams`) e fica dentro de uma fronteira de Suspense.
    <Suspense
      fallback={
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <VariantStockScreen />
    </Suspense>
  )
}
