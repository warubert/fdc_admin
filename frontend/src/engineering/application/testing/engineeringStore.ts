// Apenas para testes: store (o de produção, com gateways falsos) já autenticado na Loja Alfa,
// relógio fixo e chaves de idempotência determinísticas.
import { expect, vi } from 'vitest'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../../identity/application/thunks'
import {
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  NOW,
} from '../../../resources/application/testing/fakeResourceGateways'
import { createFakeMaterialGateway } from '../../../materials/application/testing/fakeMaterialGateway'
import { createFakeProductGateway } from '../../../catalog/application/testing/fakeProductGateway'
import { createFakeVariantGateway } from '../../../catalog/application/testing/fakeVariantGateway'
import { makeStore } from '../../../store/store'
import {
  createFakeSpecificationGateway,
  type FakeSpecificationGateway,
} from './fakeSpecificationGateway'

export const ENGINEERING_PERMISSIONS = [
  'catalog.products.read',
  'engineering.read',
  'engineering.manage',
  'materials.read',
  'resources.read',
]

export interface EngineeringGateways {
  specificationGateway?: FakeSpecificationGateway
  materialGateway?: ReturnType<typeof createFakeMaterialGateway>
  workCenterGateway?: ReturnType<typeof createFakeWorkCenterGateway>
  machineGateway?: ReturnType<typeof createFakeMachineGateway>
  productGateway?: ReturnType<typeof createFakeProductGateway>
  variantGateway?: ReturnType<typeof createFakeVariantGateway>
}

export async function setupEngineeringStore(
  options: EngineeringGateways & {
    newIdempotencyKey?: () => string
    permissions?: string[]
  } = {},
) {
  const specificationGateway = options.specificationGateway ?? createFakeSpecificationGateway()
  const materialGateway = options.materialGateway ?? createFakeMaterialGateway()
  const workCenterGateway = options.workCenterGateway ?? createFakeWorkCenterGateway()
  const machineGateway = options.machineGateway ?? createFakeMachineGateway()
  const productGateway = options.productGateway ?? createFakeProductGateway()
  const variantGateway = options.variantGateway ?? createFakeVariantGateway()
  let keyCount = 0
  const newIdempotencyKey = options.newIdempotencyKey ?? (() => `chave-${(keyCount += 1)}`)
  const gateway = createFakeIdentityGateway({
    getIdentity: ok(
      buildIdentity({
        activeTenantId: 'tenant-a',
        memberships: [membership({ permissions: options.permissions ?? ENGINEERING_PERMISSIONS })],
      }),
    ),
  })
  const store = makeStore({
    gateway,
    clock: { now: () => NOW },
    specificationGateway,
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
    specificationGateway,
    materialGateway,
    workCenterGateway,
    machineGateway,
    productGateway,
    variantGateway,
  }
}
