// Apenas para testes: store (o de produção, com gateways falsos) já autenticado na Loja Alfa,
// relógio fixo e chaves de idempotência determinísticas.
import { expect, vi } from 'vitest'
import { createFakeProductGateway } from '../../../catalog/application/testing/fakeProductGateway'
import { createFakeVariantGateway } from '../../../catalog/application/testing/fakeVariantGateway'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../../identity/application/thunks'
import { createFakeMaterialGateway } from '../../../materials/application/testing/fakeMaterialGateway'
import {
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  NOW,
} from '../../../resources/application/testing/fakeResourceGateways'
import { makeStore } from '../../../store/store'
import { createFakeActualCostGateway, type FakeActualCostGateway } from './fakeActualCostGateway'
import {
  createFakeOverheadRateGateway,
  type FakeOverheadRateGateway,
} from './fakeOverheadRateGateway'
import { createFakeVariantCostGateway, type FakeVariantCostGateway } from './fakeVariantCostGateway'

export const COSTING_PERMISSIONS = [
  'catalog.products.read',
  'costing.read',
  'costing.manage',
  'materials.read',
  'resources.read',
]

export interface CostingGateways {
  variantCostGateway?: FakeVariantCostGateway
  actualCostGateway?: FakeActualCostGateway
  overheadRateGateway?: FakeOverheadRateGateway
  materialGateway?: ReturnType<typeof createFakeMaterialGateway>
  workCenterGateway?: ReturnType<typeof createFakeWorkCenterGateway>
  machineGateway?: ReturnType<typeof createFakeMachineGateway>
  productGateway?: ReturnType<typeof createFakeProductGateway>
  variantGateway?: ReturnType<typeof createFakeVariantGateway>
}

export async function setupCostingStore(
  options: CostingGateways & {
    newIdempotencyKey?: () => string
    permissions?: string[]
  } = {},
) {
  const variantCostGateway = options.variantCostGateway ?? createFakeVariantCostGateway()
  const overheadRateGateway = options.overheadRateGateway ?? createFakeOverheadRateGateway()
  const materialGateway = options.materialGateway ?? createFakeMaterialGateway()
  const workCenterGateway = options.workCenterGateway ?? createFakeWorkCenterGateway()
  const machineGateway = options.machineGateway ?? createFakeMachineGateway()
  const productGateway = options.productGateway ?? createFakeProductGateway()
  const variantGateway = options.variantGateway ?? createFakeVariantGateway()
  const actualCostGateway = options.actualCostGateway ?? createFakeActualCostGateway()
  let keyCount = 0
  const newIdempotencyKey = options.newIdempotencyKey ?? (() => `chave-${(keyCount += 1)}`)
  const gateway = createFakeIdentityGateway({
    getIdentity: ok(
      buildIdentity({
        activeTenantId: 'tenant-a',
        memberships: [membership({ permissions: options.permissions ?? COSTING_PERMISSIONS })],
      }),
    ),
  })
  const store = makeStore({
    gateway,
    clock: { now: () => NOW },
    variantCostGateway,
    actualCostGateway,
    overheadRateGateway,
    materialGateway,
    workCenterGateway,
    machineGateway,
    productGateway,
    variantGateway,
    newIdempotencyKey,
  })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha-de-teste' }))
  await vi.waitFor(() => expect(store.getState().identity.status).toBe('ready'))
  return {
    store,
    gateway,
    variantCostGateway,
    actualCostGateway,
    overheadRateGateway,
    materialGateway,
    workCenterGateway,
    machineGateway,
    productGateway,
    variantGateway,
  }
}
