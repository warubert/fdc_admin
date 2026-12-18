// Apenas para testes: store mínimo (identidade + materiais) já autenticado na Loja Alfa.
import {
  combineSlices,
  configureStore,
  type Middleware,
  type UnknownAction,
} from '@reduxjs/toolkit'
import { expect, vi } from 'vitest'
import {
  createCredentialStore,
  createRequestScope,
} from '../../../identity/application/credentials'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../../identity/application/thunks'
import { identitySlice } from '../../../identity/state/identitySlice'
import { sessionSlice } from '../../../identity/state/sessionSlice'
import { materialCategoriesSlice } from '../../state/materialCategoriesSlice'
import { materialsSlice } from '../../state/materialsSlice'
import {
  createFakeMaterialStockGateway,
  type FakeMaterialStockGateway,
} from '../../../materialStock/application/testing/fakeMaterialStockGateway'
import { materialStockSlice } from '../../../materialStock/state/materialStockSlice'
import {
  createFakeMaterialCategoryGateway,
  type FakeMaterialCategoryGateway,
} from './fakeMaterialCategoryGateway'
import { createFakeMaterialGateway, type FakeMaterialGateway } from './fakeMaterialGateway'

export const MATERIALS_WRITER = membership({ permissions: ['materials.read', 'materials.manage'] })

export async function setupMaterialsStore(
  gateways: {
    materialCategoryGateway?: FakeMaterialCategoryGateway
    materialGateway?: FakeMaterialGateway
    materialStockGateway?: FakeMaterialStockGateway
    newIdempotencyKey?: () => string
  } = {},
) {
  const materialCategoryGateway =
    gateways.materialCategoryGateway ?? createFakeMaterialCategoryGateway()
  const materialGateway = gateways.materialGateway ?? createFakeMaterialGateway()
  const materialStockGateway = gateways.materialStockGateway ?? createFakeMaterialStockGateway()
  let keyCount = 0
  const newIdempotencyKey = gateways.newIdempotencyKey ?? (() => `chave-${(keyCount += 1)}`)
  const gateway = createFakeIdentityGateway({
    getIdentity: ok(buildIdentity({ activeTenantId: 'tenant-a', memberships: [MATERIALS_WRITER] })),
  })
  const requestScope = createRequestScope()
  const extra = {
    gateway,
    credentials: createCredentialStore(),
    requestScope,
    clock: { now: () => 0 },
    materialCategoryGateway,
    materialGateway,
    materialStockGateway,
    newIdempotencyKey,
  }
  const actions: UnknownAction[] = []
  const recorder: Middleware = () => (next) => (action) => {
    actions.push(action as UnknownAction)
    return next(action)
  }
  const store = configureStore({
    reducer: combineSlices(
      sessionSlice,
      identitySlice,
      materialCategoriesSlice,
      materialsSlice,
      materialStockSlice,
    ),
    middleware: (getDefault) => getDefault({ thunk: { extraArgument: extra } }).concat(recorder),
  })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
  await vi.waitFor(() => expect(store.getState().identity.status).toBe('ready'))
  return {
    store,
    gateway,
    materialCategoryGateway,
    materialGateway,
    materialStockGateway,
    requestScope,
    actions,
  }
}
