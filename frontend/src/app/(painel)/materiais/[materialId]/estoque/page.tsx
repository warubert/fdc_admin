import { Suspense } from 'react'
import { MATERIAL_MESSAGE_CLASS } from '../../../../../materials/ui/materialsStyles'
import { MaterialStockScreen } from '../../../../../materialStock/ui/MaterialStockScreen'

export default function MaterialStockPage() {
  return (
    // Mesmo padrão das demais rotas do painel: Client Component que lê o endereço
    // (`useParams`) dentro de uma fronteira de Suspense.
    <Suspense
      fallback={
        <p className={MATERIAL_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <MaterialStockScreen />
    </Suspense>
  )
}
