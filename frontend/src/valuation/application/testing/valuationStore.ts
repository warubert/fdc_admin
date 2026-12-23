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
import { createFakeValuationGateway, type FakeValuationGateway } from './fakeValuationGateway'

export const VALUATION_PERMISSIONS = [
  'inventory.stock.read',
  'inventory.stock.adjust',
  'inventory.costs.read',
]

export async function setupValuationStore(
  options: {
    valuationGateway?: FakeValuationGateway
    newIdempotencyKey?: () => string
    permissions?: string[]
  } = {},
) {
  const valuationGateway = options.valuationGateway ?? createFakeValuationGateway()
  let keyCount = 0
  const newIdempotencyKey = options.newIdempotencyKey ?? (() => `chave-${(keyCount += 1)}`)
  const gateway = createFakeIdentityGateway({
    getIdentity: ok(
      buildIdentity({
        activeTenantId: 'tenant-a',
        memberships: [membership({ permissions: options.permissions ?? VALUATION_PERMISSIONS })],
      }),
    ),
  })
  const store = makeStore({
    gateway,
    clock: { now: () => NOW },
    valuationGateway,
    newIdempotencyKey,
  })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha-de-teste' }))
  await vi.waitFor(() => expect(store.getState().identity.status).toBe('ready'))
  return { store, gateway, valuationGateway }
}
