import { Suspense } from 'react'
import { MaterialDetailScreen } from '../../../../materials/ui/MaterialDetailScreen'
import { MATERIAL_MESSAGE_CLASS } from '../../../../materials/ui/materialsStyles'

export default function MaterialPage() {
  return (
    // Mantém o padrão das demais rotas do painel: a tela é um Client Component que lê o
    // endereço (`useParams`) e fica dentro de uma fronteira de Suspense.
    <Suspense
      fallback={
        <p className={MATERIAL_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <MaterialDetailScreen />
    </Suspense>
  )
}
