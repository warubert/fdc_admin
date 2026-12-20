import { Suspense } from 'react'
import { ResourcesIndexScreen } from '../../../resources/ui/ResourcesIndexScreen'
import { RESOURCE_MESSAGE_CLASS } from '../../../resources/ui/resourcesStyles'

export default function ResourcesPage() {
  return (
    <Suspense
      fallback={
        <p className={RESOURCE_MESSAGE_CLASS} role="status">
          Carregando…
        </p>
      }
    >
      <ResourcesIndexScreen />
    </Suspense>
  )
}
