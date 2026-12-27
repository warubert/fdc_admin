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
import { failResult, okResult } from './testing/fakeCategoryGateway'
import {
  createFakeVariantGateway,
  paginateVariants,
  variants,
  type FakeVariantGateway,
} from './testing/fakeVariantGateway'
import {
  archiveVariant,
  createVariant,
  loadVariantPage,
  locateVariant,
  updateVariant,
} from './variantThunks'

const writer = membership({ permissions: ['catalog.products.read', 'catalog.products.write'] })

async function setup(variantGateway = createFakeVariantGateway()) {
  const gateway = createFakeIdentityGateway({
    getIdentity: ok(buildIdentity({ activeTenantId: 'tenant-a', memberships: [writer] })),
  })
  const requestScope = createRequestScope()
  const extra = {
    gateway,
    credentials: createCredentialStore(),
    requestScope,
    clock: { now: () => 0 },
    variantGateway,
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
  return { store, gateway, variantGateway, requestScope, actions }
}

const input = {
  name: 'Azul M',
  price: null,
  sku: 'cam-azul-m',
  options: [
    { name: 'Tamanho', value: 'M' },
    { name: 'Cor', value: 'Azul' },
  ],
}

describe('loadVariantPage', () => {
  it('consulta a página do produto pelo deslocamento, com o sinal do escopo', async () => {
    const all = variants(30)
    const { store, variantGateway, requestScope } = await setup(
      createFakeVariantGateway({ list: paginateVariants(all) }),
    )
    const result = await store.dispatch(loadVariantPage({ productId: 'p1', page: 2 }))
    expect(result.payload).toEqual(all.slice(25, 30))
    expect(variantGateway.calls.list[0]).toEqual({
      productId: 'p1',
      limit: 25,
      offset: 25,
      signal: requestScope.signal(),
    })
  })
})

type TestStore = Awaited<ReturnType<typeof setup>>['store']
type Run = (store: TestStore) => Promise<{ type: string; payload?: unknown; meta: unknown }>

const RUNS: Record<string, Run> = {
  loadVariantPage: (store) => store.dispatch(loadVariantPage({ productId: 'p1', page: 1 })),
  createVariant: (store) => store.dispatch(createVariant({ productId: 'p1', input })),
  updateVariant: (store) =>
    store.dispatch(updateVariant({ productId: 'p1', variantId: 'v1', input })),
  archiveVariant: (store) => store.dispatch(archiveVariant({ variantId: 'v1' })),
}

type Method = keyof FakeVariantGateway['calls']

const CASES = [
  ['loadVariantPage', 'list', okResult([])],
  ['createVariant', 'create', okResult({ id: 'v9' })],
  ['updateVariant', 'update', okResult(undefined)],
  ['archiveVariant', 'archive', okResult(undefined)],
] as const

describe('sucesso e erro', () => {
  it.each(CASES)('%s resolve com o valor do gateway', async (name, method, value) => {
    const { store } = await setup(createFakeVariantGateway({ [method]: value }))
    const result = await RUNS[name](store)
    expect(result.meta).toMatchObject({ requestStatus: 'fulfilled' })
    expect(result.payload).toEqual((value as { value: unknown }).value)
  })

  it.each(CASES)('%s rejeita com o erro do gateway', async (name, method) => {
    const { store } = await setup(createFakeVariantGateway({ [method]: failResult('not_found') }))
    const result = await RUNS[name](store)
    expect(result.payload).toEqual({ kind: 'not_found' })
    expect(result.meta).toMatchObject({ requestStatus: 'rejected', discarded: false })
  })
})

describe('mutações', () => {
  it('enviam os argumentos com o conjunto completo de opções', async () => {
    const { store, variantGateway } = await setup()
    await store.dispatch(createVariant({ productId: 'p1', input }))
    await store.dispatch(updateVariant({ productId: 'p1', variantId: 'v1', input }))
    await store.dispatch(archiveVariant({ variantId: 'v2' }))
    expect(variantGateway.calls.create).toEqual([{ productId: 'p1', input }])
    expect(variantGateway.calls.update).toEqual([{ productId: 'p1', variantId: 'v1', input }])
    expect(variantGateway.calls.archive).toEqual(['v2'])
  })

  it.each(['duplicate_sku', 'duplicate_variant_combination'] as const)(
    'preserva o reason %s do conflito',
    async (reason) => {
      const conflict = { ok: false as const, error: { kind: 'conflict' as const, reason } }
      const { store } = await setup(
        createFakeVariantGateway({ create: conflict, update: conflict }),
      )
      expect((await RUNS.createVariant(store)).payload).toEqual({ kind: 'conflict', reason })
      expect((await RUNS.updateVariant(store)).payload).toEqual({ kind: 'conflict', reason })
    },
  )

  it.each([
    ['createVariant', 'create'],
    ['updateVariant', 'update'],
    ['archiveVariant', 'archive'],
  ] as const)('%s não repete depois de falha de rede', async (name, method) => {
    const variantGateway = createFakeVariantGateway({ [method]: failResult('network') })
    const { store } = await setup(variantGateway)
    expect((await RUNS[name](store)).payload).toEqual({ kind: 'network' })
    expect(variantGateway.calls[method]).toHaveLength(1)
  })
})

describe('descarte na troca de loja', () => {
  it.each(CASES)('%s descarta o resultado', async (name, method: Method, value) => {
    const pending = deferred<Result<unknown>>()
    const variantGateway = createFakeVariantGateway()
    variantGateway.respond(method, (() => pending.promise) as never)
    const context = await setup(variantGateway)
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
    const { store, gateway, actions } = await setup(
      createFakeVariantGateway({ [method]: failResult('forbidden') }),
    )
    const loadsBefore = gateway.calls.getIdentity.length
    const result = await RUNS[name](store)
    expect(result.payload).toEqual({ kind: 'forbidden' })
    expect(gateway.calls.getIdentity.length).toBe(loadsBefore + 1)
    const types = actions.map((action) => action.type)
    expect(types.indexOf('identity/handleForbidden/pending')).toBeLessThan(
      types.indexOf(result.type),
    )
  })
})

describe('locateVariant', () => {
  const target = { productId: 'p1', variantId: 'v-130' }

  it('acha a variante na primeira página (limit 100) e usa o sinal do escopo', async () => {
    const all = variants(50)
    const { store, variantGateway, requestScope } = await setup(
      createFakeVariantGateway({ list: paginateVariants(all) }),
    )
    const result = await store.dispatch(locateVariant({ productId: 'p1', variantId: 'v-7' }))
    expect(result.payload).toEqual(all[6])
    expect(variantGateway.calls.list).toEqual([
      { productId: 'p1', limit: 100, offset: 0, signal: requestScope.signal() },
    ])
  })

  it('percorre a segunda página quando a primeira vem completa', async () => {
    const all = variants(150)
    const { store, variantGateway } = await setup(
      createFakeVariantGateway({ list: paginateVariants(all) }),
    )
    const result = await store.dispatch(locateVariant(target))
    expect(result.payload).toEqual(all[129])
    expect(variantGateway.calls.list.map((call) => call.offset)).toEqual([0, 100])
  })

  it('página incompleta sem a variante → not_found', async () => {
    const { store, variantGateway } = await setup(
      createFakeVariantGateway({ list: paginateVariants(variants(30)) }),
    )
    const result = await store.dispatch(locateVariant(target))
    expect(result.payload).toEqual({ kind: 'not_found' })
    expect(result.meta).toMatchObject({ requestStatus: 'rejected', discarded: false })
    expect(variantGateway.calls.list).toHaveLength(1)
  })

  it('lista vazia → not_found', async () => {
    const { store } = await setup(createFakeVariantGateway({ list: okResult([]) }))
    expect((await store.dispatch(locateVariant(target))).payload).toEqual({ kind: 'not_found' })
  })

  it('para no deslocamento máximo de 10.000', async () => {
    const full = variants(100)
    const { store, variantGateway } = await setup(
      createFakeVariantGateway({ list: () => okResult(full) }),
    )
    const result = await store.dispatch(locateVariant(target))
    expect(result.payload).toEqual({ kind: 'not_found' })
    const offsets = variantGateway.calls.list.map((call) => call.offset)
    expect(offsets[0]).toBe(0)
    expect(offsets.at(-1)).toBe(10_000)
    expect(offsets).toHaveLength(101)
  })

  it.each(['not_found', 'network', 'unavailable', 'validation'] as const)(
    'erro %s da lista interrompe a busca',
    async (kind) => {
      const { store, variantGateway } = await setup(
        createFakeVariantGateway({ list: failResult(kind) }),
      )
      const result = await store.dispatch(locateVariant(target))
      expect(result.payload).toEqual({ kind })
      expect(variantGateway.calls.list).toHaveLength(1)
    },
  )

  it('descarta o resultado quando a loja muda durante a busca', async () => {
    const pending = deferred<Result<ReturnType<typeof variants>>>()
    const context = await setup(createFakeVariantGateway({ list: () => pending.promise }))
    context.gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    context.gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    await context.store.dispatch(handleForbidden())
    const running = context.store.dispatch(locateVariant(target))
    await context.store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(okResult(variants(200)))
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
    expect(context.variantGateway.calls.list).toHaveLength(1)
  })

  it('403 recarrega as permissões antes de rejeitar', async () => {
    const { store, gateway } = await setup(
      createFakeVariantGateway({ list: failResult('forbidden') }),
    )
    const loadsBefore = gateway.calls.getIdentity.length
    const result = await store.dispatch(locateVariant(target))
    expect(result.payload).toEqual({ kind: 'forbidden' })
    expect(gateway.calls.getIdentity.length).toBe(loadsBefore + 1)
  })
})
