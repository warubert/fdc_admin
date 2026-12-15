import {
  combineSlices,
  configureStore,
  type Middleware,
  type UnknownAction,
} from '@reduxjs/toolkit'
import { describe, expect, it, vi } from 'vitest'
import { createCredentialStore, createRequestScope } from '../../identity/application/credentials'
import {
  buildIdentity,
  createFakeIdentityGateway,
  deferred,
  membership,
  ok,
  twoTenantIdentity,
} from '../../identity/application/testing/fakeIdentityGateway'
import { handleForbidden, login, selectTenant } from '../../identity/application/thunks'
import { identitySlice } from '../../identity/state/identitySlice'
import { sessionSlice } from '../../identity/state/sessionSlice'
import type { Category } from '../domain/category'
import {
  createCategory,
  deleteCategory,
  loadCategoryIndex,
  loadCategoryPage,
  updateCategory,
} from './categoryThunks'
import type { Result } from './ports'
import {
  categories,
  createFakeCategoryGateway,
  failResult,
  okResult,
  paginate,
} from './testing/fakeCategoryGateway'

const writer = membership({ permissions: ['catalog.products.read', 'catalog.products.write'] })

/** Store só com os slices de identidade, já autenticado e com a Loja Alfa ativa. */
async function setup(categoryGateway = createFakeCategoryGateway()) {
  const gateway = createFakeIdentityGateway({
    getIdentity: ok(buildIdentity({ activeTenantId: 'tenant-a', memberships: [writer] })),
  })
  const requestScope = createRequestScope()
  const extra = {
    gateway,
    credentials: createCredentialStore(),
    requestScope,
    clock: { now: () => 0 },
    categoryGateway,
  }
  const actions: UnknownAction[] = []
  const recorder: Middleware = () => (next) => (action) => {
    actions.push(action as UnknownAction)
    return next(action)
  }
  const store = configureStore({
    reducer: combineSlices(sessionSlice, identitySlice),
    middleware: (getDefault) => getDefault({ thunk: { extraArgument: extra } }).concat(recorder),
  })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
  await vi.waitFor(() => expect(store.getState().identity.status).toBe('ready'))
  return { store, gateway, categoryGateway, requestScope, actions }
}

const input = { name: 'Roupas', slug: null, parentId: null }

describe('loadCategoryPage', () => {
  it('consulta a página pelo deslocamento e devolve os itens', async () => {
    const all = categories(30)
    const { store, categoryGateway, requestScope } = await setup(
      createFakeCategoryGateway({ list: paginate(all) }),
    )
    const result = await store.dispatch(loadCategoryPage({ page: 2 }))
    expect(loadCategoryPage.fulfilled.match(result)).toBe(true)
    expect(result.payload).toEqual(all.slice(25, 30))
    expect(categoryGateway.calls.list[0]).toMatchObject({ limit: 25, offset: 25 })
    expect(categoryGateway.calls.list[0].signal).toBe(requestScope.signal())
  })

  it('rejeita com o erro do gateway', async () => {
    const { store } = await setup(createFakeCategoryGateway({ list: failResult('unavailable') }))
    const result = await store.dispatch(loadCategoryPage({ page: 1 }))
    expect(loadCategoryPage.rejected.match(result)).toBe(true)
    expect(result.payload).toEqual({ kind: 'unavailable' })
    expect(result.meta).toMatchObject({ discarded: false })
  })
})

describe('loadCategoryIndex', () => {
  it.each([
    [0, 1, false],
    [1, 1, false],
    [100, 2, false],
    [250, 3, false],
    [1_050, 10, true],
  ])('com %i categorias faz %i consultas (truncated=%s)', async (total, calls, truncated) => {
    const all = categories(total)
    const { store, categoryGateway } = await setup(
      createFakeCategoryGateway({ list: paginate(all) }),
    )
    const result = await store.dispatch(loadCategoryIndex())
    expect(loadCategoryIndex.fulfilled.match(result)).toBe(true)
    const payload = result.payload as { items: Category[]; truncated: boolean }
    expect(payload.items).toHaveLength(Math.min(total, 1_000))
    expect(payload.truncated).toBe(truncated)
    expect(categoryGateway.calls.list).toHaveLength(calls)
    expect(categoryGateway.calls.list.map((call) => call.limit)).toEqual(Array(calls).fill(100))
    expect(categoryGateway.calls.list.map((call) => call.offset)).toEqual(
      Array.from({ length: calls }, (_, index) => index * 100),
    )
  })

  it('para na primeira página com falha e rejeita com o erro dela', async () => {
    const all = categories(250)
    const { store, categoryGateway } = await setup(
      createFakeCategoryGateway({
        list: (page) => (page.offset === 100 ? failResult('network') : paginate(all)(page)),
      }),
    )
    const result = await store.dispatch(loadCategoryIndex())
    expect(loadCategoryIndex.rejected.match(result)).toBe(true)
    expect(result.payload).toEqual({ kind: 'network' })
    expect(categoryGateway.calls.list).toHaveLength(2)
  })
})

type TestStore = Awaited<ReturnType<typeof setup>>['store']
type Run = (store: TestStore) => Promise<{ type: string; payload?: unknown; meta: unknown }>

const RUNS: Record<string, Run> = {
  loadCategoryPage: (store) => store.dispatch(loadCategoryPage({ page: 1 })),
  loadCategoryIndex: (store) => store.dispatch(loadCategoryIndex()),
  createCategory: (store) => store.dispatch(createCategory(input)),
  updateCategory: (store) => store.dispatch(updateCategory({ id: 'c1', input })),
  deleteCategory: (store) => store.dispatch(deleteCategory({ id: 'c1' })),
}

type Method = 'list' | 'create' | 'update' | 'remove'

describe('descarte na troca de loja', () => {
  it.each([
    ['loadCategoryPage', 'list', okResult([])],
    ['loadCategoryIndex', 'list', okResult([])],
    ['createCategory', 'create', okResult({ id: 'x' })],
    ['updateCategory', 'update', okResult(undefined)],
    ['deleteCategory', 'remove', okResult(undefined)],
  ] as const)('%s descarta o resultado', async (name, method: Method, value) => {
    const pending = deferred<Result<unknown>>()
    const categoryGateway = createFakeCategoryGateway()
    categoryGateway.respond(method, (() => pending.promise) as never)
    const context = await setup(categoryGateway)
    context.gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    context.gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    // Recarrega a identidade com duas lojas para permitir a troca.
    await context.store.dispatch(handleForbidden())
    const running = RUNS[name](context.store)
    await context.store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(value as Result<unknown>)
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})

describe('mutações', () => {
  it('createCategory devolve o id e envia os dados uma vez', async () => {
    const { store, categoryGateway } = await setup()
    const result = await store.dispatch(createCategory(input))
    expect(result.payload).toEqual({ id: 'new-id' })
    expect(categoryGateway.calls.create).toEqual([input])
  })

  it.each([
    ['createCategory', 'create'],
    ['updateCategory', 'update'],
    ['deleteCategory', 'remove'],
  ] as const)('%s não repete depois de falha de rede', async (name, method) => {
    const categoryGateway = createFakeCategoryGateway({ [method]: failResult('network') })
    const { store } = await setup(categoryGateway)
    const result = await RUNS[name](store)
    expect(result.payload).toEqual({ kind: 'network' })
    expect(result.meta).toMatchObject({ requestStatus: 'rejected', discarded: false })
    expect(categoryGateway.calls[method]).toHaveLength(1)
  })

  it('updateCategory e deleteCategory enviam o id', async () => {
    const { store, categoryGateway } = await setup()
    await store.dispatch(updateCategory({ id: 'c1', input }))
    await store.dispatch(deleteCategory({ id: 'c2' }))
    expect(categoryGateway.calls.update).toEqual([{ id: 'c1', input }])
    expect(categoryGateway.calls.remove).toEqual(['c2'])
  })
})

describe('403', () => {
  it.each([
    ['loadCategoryPage', 'list'],
    ['loadCategoryIndex', 'list'],
    ['createCategory', 'create'],
    ['updateCategory', 'update'],
    ['deleteCategory', 'remove'],
  ] as const)('%s recarrega as permissões antes de rejeitar', async (name, method) => {
    const categoryGateway = createFakeCategoryGateway({ [method]: failResult('forbidden') })
    const { store, gateway, actions } = await setup(categoryGateway)
    const loadsBefore = gateway.calls.getIdentity.length
    const result = await RUNS[name](store)
    expect(result.payload).toEqual({ kind: 'forbidden' })
    expect(gateway.calls.getIdentity.length).toBe(loadsBefore + 1)
    const types = actions.map((action) => action.type)
    const forbiddenAt = types.indexOf('identity/handleForbidden/pending')
    expect(forbiddenAt).toBeGreaterThanOrEqual(0)
    expect(forbiddenAt).toBeLessThan(types.indexOf(result.type))
  })
})
