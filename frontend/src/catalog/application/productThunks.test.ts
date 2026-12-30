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
import type { Result } from './ports'
import {
  activateProduct,
  archiveProduct,
  createProduct,
  loadProduct,
  loadProductCategories,
  loadProductPage,
  replaceProductCategories,
  updateProduct,
} from './productThunks'
import {
  createFakeProductGateway,
  failResult,
  okResult,
  paginateProducts,
  product,
  products,
  type FakeProductGateway,
} from './testing/fakeProductGateway'

const writer = membership({ permissions: ['catalog.products.read', 'catalog.products.write'] })

/** Store só com os slices de identidade, já autenticado e com a Loja Alfa ativa. */
async function setup(productGateway = createFakeProductGateway()) {
  const gateway = createFakeIdentityGateway({
    getIdentity: ok(buildIdentity({ activeTenantId: 'tenant-a', memberships: [writer] })),
  })
  const requestScope = createRequestScope()
  const extra = {
    gateway,
    credentials: createCredentialStore(),
    requestScope,
    clock: { now: () => 0 },
    productGateway,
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
  return { store, gateway, productGateway, requestScope, actions }
}

const input = {
  name: 'Camiseta',
  slug: null,
  description: null,
  price: null,
  requiresHeight: true,
  package: null,
}
const roupas = { id: 'c1', name: 'Roupas', slug: 'roupas', parentId: null }

describe('consultas', () => {
  it('loadProductPage consulta pelo deslocamento e pelo estado, com o sinal do escopo', async () => {
    const all = products(30)
    const { store, productGateway, requestScope } = await setup(
      createFakeProductGateway({ list: paginateProducts(all) }),
    )
    const result = await store.dispatch(loadProductPage({ page: 2, status: null }))
    expect(loadProductPage.fulfilled.match(result)).toBe(true)
    expect(result.payload).toEqual(all.slice(25, 30))
    expect(productGateway.calls.list[0]).toMatchObject({ limit: 25, offset: 25, status: null })
    expect(productGateway.calls.list[0].signal).toBe(requestScope.signal())

    await store.dispatch(loadProductPage({ page: 1, status: 'active' }))
    expect(productGateway.calls.list[1]).toMatchObject({ limit: 25, offset: 0, status: 'active' })
  })

  it('loadProduct lê o produto com o sinal do escopo', async () => {
    const { store, productGateway, requestScope } = await setup()
    const result = await store.dispatch(loadProduct({ productId: 'p1' }))
    expect(result.payload).toEqual(product())
    expect(productGateway.calls.get[0]).toEqual({ id: 'p1', signal: requestScope.signal() })
  })

  it('loadProductCategories lê as associações com o sinal do escopo', async () => {
    const { store, productGateway, requestScope } = await setup(
      createFakeProductGateway({ listCategories: okResult([roupas]) }),
    )
    const result = await store.dispatch(loadProductCategories({ productId: 'p1' }))
    expect(result.payload).toEqual([roupas])
    expect(productGateway.calls.listCategories[0]).toEqual({
      id: 'p1',
      signal: requestScope.signal(),
    })
  })
})

type TestStore = Awaited<ReturnType<typeof setup>>['store']
type Run = (store: TestStore) => Promise<{ type: string; payload?: unknown; meta: unknown }>

const RUNS: Record<string, Run> = {
  loadProductPage: (store) => store.dispatch(loadProductPage({ page: 1, status: null })),
  loadProduct: (store) => store.dispatch(loadProduct({ productId: 'p1' })),
  createProduct: (store) => store.dispatch(createProduct(input)),
  updateProduct: (store) => store.dispatch(updateProduct({ productId: 'p1', input })),
  activateProduct: (store) => store.dispatch(activateProduct({ productId: 'p1' })),
  archiveProduct: (store) => store.dispatch(archiveProduct({ productId: 'p1' })),
  loadProductCategories: (store) => store.dispatch(loadProductCategories({ productId: 'p1' })),
  replaceProductCategories: (store) =>
    store.dispatch(replaceProductCategories({ productId: 'p1', categoryIds: ['c1'] })),
}

type Method = keyof FakeProductGateway['calls']

const CASES = [
  ['loadProductPage', 'list', okResult([])],
  ['loadProduct', 'get', okResult(product())],
  ['createProduct', 'create', okResult({ id: 'x' })],
  ['updateProduct', 'update', okResult(undefined)],
  ['activateProduct', 'activate', okResult(undefined)],
  ['archiveProduct', 'archive', okResult(undefined)],
  ['loadProductCategories', 'listCategories', okResult([])],
  ['replaceProductCategories', 'replaceCategories', okResult(undefined)],
] as const

describe('sucesso e erro', () => {
  it.each(CASES)('%s resolve com o valor do gateway', async (name, method, value) => {
    const productGateway = createFakeProductGateway({ [method]: value })
    const { store } = await setup(productGateway)
    const result = await RUNS[name](store)
    expect(result.meta).toMatchObject({ requestStatus: 'fulfilled' })
    expect(result.payload).toEqual((value as { value: unknown }).value)
  })

  it.each(CASES)('%s rejeita com o erro do gateway', async (name, method) => {
    const productGateway = createFakeProductGateway({ [method]: failResult('unavailable') })
    const { store } = await setup(productGateway)
    const result = await RUNS[name](store)
    expect(result.payload).toEqual({ kind: 'unavailable' })
    expect(result.meta).toMatchObject({ requestStatus: 'rejected', discarded: false })
  })
})

describe('mutações', () => {
  it('enviam os argumentos uma vez', async () => {
    const { store, productGateway } = await setup()
    await store.dispatch(createProduct(input))
    await store.dispatch(updateProduct({ productId: 'p1', input }))
    await store.dispatch(activateProduct({ productId: 'p2' }))
    await store.dispatch(archiveProduct({ productId: 'p3' }))
    await store.dispatch(replaceProductCategories({ productId: 'p4', categoryIds: [] }))
    expect(productGateway.calls.create).toEqual([input])
    expect(productGateway.calls.update).toEqual([{ id: 'p1', input }])
    expect(productGateway.calls.activate).toEqual(['p2'])
    expect(productGateway.calls.archive).toEqual(['p3'])
    expect(productGateway.calls.replaceCategories).toEqual([{ id: 'p4', categoryIds: [] }])
  })

  it.each([
    ['createProduct', 'create'],
    ['updateProduct', 'update'],
    ['activateProduct', 'activate'],
    ['archiveProduct', 'archive'],
    ['replaceProductCategories', 'replaceCategories'],
  ] as const)('%s não repete depois de falha de rede', async (name, method) => {
    const productGateway = createFakeProductGateway({ [method]: failResult('network') })
    const { store } = await setup(productGateway)
    const result = await RUNS[name](store)
    expect(result.payload).toEqual({ kind: 'network' })
    expect(productGateway.calls[method]).toHaveLength(1)
  })
})

describe('descarte na troca de loja', () => {
  it.each(CASES)('%s descarta o resultado', async (name, method: Method, value) => {
    const pending = deferred<Result<unknown>>()
    const productGateway = createFakeProductGateway()
    productGateway.respond(method, (() => pending.promise) as never)
    const context = await setup(productGateway)
    context.gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    context.gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    await context.store.dispatch(handleForbidden())
    const running = RUNS[name](context.store)
    await context.store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(value as Result<unknown>)
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})

describe('403', () => {
  it.each(CASES)('%s recarrega as permissões antes de rejeitar', async (name, method) => {
    const productGateway = createFakeProductGateway({ [method]: failResult('forbidden') })
    const { store, gateway, actions } = await setup(productGateway)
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
