// Apenas para testes: renderiza telas de recursos com loja ativa e gateways falsos.
import { waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import type { Mock } from 'vitest'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../../identity/application/thunks'
import type { Identity } from '../../../identity/domain/types'
import { UnsavedChangesProvider } from '../../../identity/ui/UnsavedChanges'
import { makeStore, type AppStore } from '../../../store/store'
import { renderWithStore } from '../../../test/renderWithStore'
import {
  createFakeEmployeeGateway,
  createFakeJobFunctionGateway,
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  NOW,
  type FakeEmployeeGateway,
  type FakeJobFunctionGateway,
  type FakeMachineGateway,
  type FakeWorkCenterGateway,
} from '../../application/testing/fakeResourceGateways'

export const READ = ['resources.read']
export const READ_COSTS = ['resources.read', 'inventory.costs.read']
export const READ_MANAGE = ['resources.read', 'resources.manage']
/** Escritor completo: recursos, colaboradores e custos. */
export const ALL = [
  'resources.read',
  'resources.manage',
  'resources.employees.read',
  'resources.employees.manage',
  'inventory.costs.read',
]

/**
 * Estado simulado de `next/navigation`. Cada arquivo de teste o cria com `vi.hoisted` e o liga
 * em `vi.mock('next/navigation', …)` (`useRouter`, `useSearchParams`, `useParams`,
 * `usePathname`).
 */
export interface ResourcesNavigation {
  router: { push: Mock; replace: Mock }
  params: URLSearchParams
  routeParams: Record<string, string>
  pathname: string
}

/** Limpa as chamadas e define o endereço: `query`, `centroId`/`maquinaId` e o caminho. */
export function resetNavigation(
  navigation: ResourcesNavigation,
  {
    query = '',
    centroId,
    maquinaId,
    path,
  }: { query?: string; centroId?: string; maquinaId?: string; path?: string } = {},
) {
  navigation.router.push.mockReset()
  navigation.router.replace.mockReset()
  navigation.params = new URLSearchParams(query)
  navigation.routeParams = {
    ...(centroId ? { centroId } : {}),
    ...(maquinaId ? { maquinaId } : {}),
  }
  navigation.pathname =
    path ??
    (centroId
      ? `/recursos/centros/${centroId}`
      : maquinaId
        ? `/recursos/maquinas/${maquinaId}`
        : '/recursos')
}

export function activeIdentity(permissions: string[] = ALL): Identity {
  return buildIdentity({ activeTenantId: 'tenant-a', memberships: [membership({ permissions })] })
}

export interface ResourceGateways {
  workCenterGateway?: FakeWorkCenterGateway
  machineGateway?: FakeMachineGateway
  jobFunctionGateway?: FakeJobFunctionGateway
  employeeGateway?: FakeEmployeeGateway
}

/** Sessão autenticada (login falso) com a identidade já carregada, antes de renderizar. */
export async function renderResources(
  ui: ReactElement,
  {
    permissions = ALL,
    identity = activeIdentity(permissions),
    workCenterGateway = createFakeWorkCenterGateway(),
    machineGateway = createFakeMachineGateway(),
    jobFunctionGateway = createFakeJobFunctionGateway(),
    employeeGateway = createFakeEmployeeGateway(),
    newIdempotencyKey,
    beforeRender,
  }: ResourceGateways & {
    permissions?: string[]
    identity?: Identity
    newIdempotencyKey?: () => string
    /** Ajusta o store depois do login e antes de renderizar (ex.: sinal de troca já emitido). */
    beforeRender?: (store: AppStore) => void
  } = {},
) {
  const gateway = createFakeIdentityGateway({ getIdentity: ok(identity) })
  let keyCount = 0
  const store = makeStore({
    gateway,
    clock: { now: () => NOW },
    workCenterGateway,
    machineGateway,
    jobFunctionGateway,
    employeeGateway,
    newIdempotencyKey: newIdempotencyKey ?? (() => `chave-${(keyCount += 1)}`),
  })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha-de-teste' }))
  await waitFor(() => {
    if (store.getState().identity.identity === null) throw new Error('identidade pendente')
  })
  beforeRender?.(store)
  const rendered = renderWithStore(<UnsavedChangesProvider>{ui}</UnsavedChangesProvider>, {
    store,
  })
  return {
    ...rendered,
    gateway,
    workCenterGateway,
    machineGateway,
    jobFunctionGateway,
    employeeGateway,
  }
}
