import { Suspense } from 'react'
import { ResourcesNav } from '../../../../resources/ui/ResourcesNav'
import { RESOURCE_MESSAGE_CLASS } from '../../../../resources/ui/resourcesStyles'
import { EmployeesScreen } from '../../../../resources/ui/EmployeesScreen'

export default function EmployeesPage() {
  return (
    <>
      <ResourcesNav />
      {/* `useSearchParams` (página e filtro no endereço) exige uma fronteira de Suspense. */}
      <Suspense
        fallback={
          <p className={RESOURCE_MESSAGE_CLASS} role="status">
            Carregando…
          </p>
        }
      >
        <EmployeesScreen />
      </Suspense>
    </>
  )
}
