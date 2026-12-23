// Apenas para testes: store (o de produção, com gateways falsos) já autenticado na Loja Alfa,
// relógio fixo e chaves de idempotência determinísticas, para os testes de thunks e de slice.
import { expect, vi } from 'vitest'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../../identity/application/thunks'
import { NOW } from '../../../resources/application/testing/fakeResourceGateways'
import { makeStore } from '../../../store/store'
import type { FakeEmployeeGateway } from '../../../resources/application/testing/fakeResourceGateways'
import {
  createFakeOutputReportGateway,
  type FakeOutputReportGateway,
} from './fakeOutputReportGateway'
import { createFakeProductionGateway, type FakeProductionGateway } from './fakeProductionGateway'

export const PRODUCTION_PERMISSIONS = ['production.read', 'production.manage']

export async function setupProductionStore(
  options: {
    productionGateway?: FakeProductionGateway
    employeeGateway?: FakeEmployeeGateway
    outputReportGateway?: FakeOutputReportGateway
    newIdempotencyKey?: () => string
    permissions?: string[]
    /** Sessão com duas lojas (a segunda é a Loja Beta), para a troca de loja. */
    twoStores?: boolean
  } = {},
) {
  const productionGateway = options.productionGateway ?? createFakeProductionGateway()
  const outputReportGateway = options.outputReportGateway ?? createFakeOutputReportGateway()
  const permissions = options.permissions ?? PRODUCTION_PERMISSIONS
  const identityFor = (activeTenantId: string) =>
    buildIdentity({
      activeTenantId,
      memberships: [
        membership({ permissions }),
        ...(options.twoStores
          ? [
              membership({
                tenantId: 'tenant-b',
                name: 'Loja Beta',
                slug: 'loja-beta',
                isOwner: false,
                role: 'auditor',
                permissions,
              }),
            ]
          : []),
      ],
    })
  let keyCount = 0
  const newIdempotencyKey = options.newIdempotencyKey ?? (() => `chave-${(keyCount += 1)}`)
  const gateway = createFakeIdentityGateway({
    getIdentity: ok(identityFor('tenant-a')),
  })
  gateway.respond('selectTenant', (tenantId) => ok(identityFor(tenantId)))
  const store = makeStore({
    gateway,
    clock: { now: () => NOW },
    productionGateway,
    outputReportGateway,
    ...(options.employeeGateway ? { employeeGateway: options.employeeGateway } : {}),
    newIdempotencyKey,
  })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha-de-teste' }))
  await vi.waitFor(() => expect(store.getState().identity.status).toBe('ready'))
  return { store, gateway, productionGateway, outputReportGateway }
}
