import { Suspense } from 'react'
import { ResourcesNav } from '../../../../../resources/ui/ResourcesNav'
import { RESOURCE_MESSAGE_CLASS } from '../../../../../resources/ui/resourcesStyles'
import { WorkCenterDetailScreen } from '../../../../../resources/ui/WorkCenterDetailScreen'

export default function WorkCenterPage() {
  return (
    <>
      <ResourcesNav />
      {/* A tela é um Client Component que lê o endereço (`useParams`) dentro de um Suspense. */}
      <Suspense
        fallback={
          <p className={RESOURCE_MESSAGE_CLASS} role="status">
            Carregando…
          </p>
        }
      >
        <WorkCenterDetailScreen />
      </Suspense>
    </>
  )
}
