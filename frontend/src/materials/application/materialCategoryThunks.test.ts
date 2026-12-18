import { describe, expect, it } from 'vitest'
import {
  deferred,
  ok,
  twoTenantIdentity,
} from '../../identity/application/testing/fakeIdentityGateway'
import { handleForbidden, selectTenant } from '../../identity/application/thunks'
import type { MaterialCategory } from '../domain/materialCategory'
import {
  createMaterialCategory,
  deleteMaterialCategory,
  loadMaterialCategoryIndex,
  loadMaterialCategoryPage,
  renameMaterialCategory,
} from './materialCategoryThunks'
import type { Result } from './ports'
import {
  createFakeMaterialCategoryGateway,
  failResult,
  materialCategories,
  okResult,
  paginateMaterialCategories,
} from './testing/fakeMaterialCategoryGateway'
import { setupMaterialsStore } from './testing/materialsStore'

const input = { name: 'Tecidos' }

const setup = (gw = createFakeMaterialCategoryGateway()) =>
  setupMaterialsStore({ materialCategoryGateway: gw })

describe('loadMaterialCategoryPage', () => {
  it('consulta a página pelo deslocamento', async () => {
    const all = materialCategories(30)
    const { store, materialCategoryGateway, requestScope } = await setup(
      createFakeMaterialCategoryGateway({ list: paginateMaterialCategories(all) }),
    )
    const result = await store.dispatch(loadMaterialCategoryPage({ page: 2 }))
    expect(loadMaterialCategoryPage.fulfilled.match(result)).toBe(true)
    expect(result.payload).toEqual(all.slice(25))
    expect(materialCategoryGateway.calls.list[0]).toMatchObject({ limit: 25, offset: 25 })
    expect(materialCategoryGateway.calls.list[0].signal).toBe(requestScope.signal())
  })

  it('rejeita com o erro do gateway', async () => {
    const { store } = await setup(
      createFakeMaterialCategoryGateway({ list: failResult('unavailable') }),
    )
    const result = await store.dispatch(loadMaterialCategoryPage({ page: 1 }))
    expect(loadMaterialCategoryPage.rejected.match(result)).toBe(true)
    expect(result.payload).toEqual({ kind: 'unavailable' })
    expect(result.meta).toMatchObject({ discarded: false })
  })
})

describe('loadMaterialCategoryIndex', () => {
  it.each([
    [0, 1, false],
    [100, 2, false],
    [250, 3, false],
    [1_050, 10, true],
  ])('com %i categorias faz %i consultas (truncated=%s)', async (total, calls, truncated) => {
    const { store, materialCategoryGateway } = await setup(
      createFakeMaterialCategoryGateway({
        list: paginateMaterialCategories(materialCategories(total)),
      }),
    )
    const result = await store.dispatch(loadMaterialCategoryIndex())
    const payload = result.payload as { items: MaterialCategory[]; truncated: boolean }
    expect(payload.items).toHaveLength(Math.min(total, 1_000))
    expect(payload.truncated).toBe(truncated)
    expect(materialCategoryGateway.calls.list).toHaveLength(calls)
    expect(materialCategoryGateway.calls.list.every((call) => call.limit === 100)).toBe(true)
  })

  it('rejeita no primeiro erro', async () => {
    const all = materialCategories(250)
    const { store, materialCategoryGateway } = await setup(
      createFakeMaterialCategoryGateway({
        list: (page) =>
          page.offset === 100 ? failResult('network') : paginateMaterialCategories(all)(page),
      }),
    )
    const result = await store.dispatch(loadMaterialCategoryIndex())
    expect(result.payload).toEqual({ kind: 'network' })
    expect(materialCategoryGateway.calls.list).toHaveLength(2)
  })
})

type TestStore = Awaited<ReturnType<typeof setup>>['store']
type Run = (store: TestStore) => Promise<{ type: string; payload?: unknown; meta: unknown }>

const RUNS: Record<string, Run> = {
  loadMaterialCategoryPage: (store) => store.dispatch(loadMaterialCategoryPage({ page: 1 })),
  loadMaterialCategoryIndex: (store) => store.dispatch(loadMaterialCategoryIndex()),
  createMaterialCategory: (store) => store.dispatch(createMaterialCategory(input)),
  renameMaterialCategory: (store) => store.dispatch(renameMaterialCategory({ id: 'c1', input })),
  deleteMaterialCategory: (store) => store.dispatch(deleteMaterialCategory({ id: 'c1' })),
}

type Method = 'list' | 'create' | 'rename' | 'remove'

describe('descarte na troca de loja', () => {
  it.each([
    ['loadMaterialCategoryPage', 'list', okResult([])],
    ['loadMaterialCategoryIndex', 'list', okResult([])],
    ['createMaterialCategory', 'create', okResult({ id: 'x', name: 'x' })],
    ['renameMaterialCategory', 'rename', okResult({ id: 'x', name: 'x' })],
    ['deleteMaterialCategory', 'remove', okResult(undefined)],
  ] as const)('%s descarta o resultado', async (name, method: Method, value) => {
    const pending = deferred<Result<unknown>>()
    const gw = createFakeMaterialCategoryGateway()
    gw.respond(method, (() => pending.promise) as never)
    const context = await setup(gw)
    context.gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    context.gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    await context.store.dispatch(handleForbidden())
    const running = RUNS[name](context.store)
    await context.store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(value as Result<unknown>)
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})

describe('mutações', () => {
  it('criar devolve a categoria e envia uma vez', async () => {
    const { store, materialCategoryGateway } = await setup()
    const result = await store.dispatch(createMaterialCategory(input))
    expect(result.payload).toEqual({ id: 'mc-new', name: 'Tecidos' })
    expect(materialCategoryGateway.calls.create).toEqual([input])
  })

  it.each([
    ['createMaterialCategory', 'create'],
    ['renameMaterialCategory', 'rename'],
    ['deleteMaterialCategory', 'remove'],
  ] as const)('%s não repete depois de falha de rede', async (name, method) => {
    const gw = createFakeMaterialCategoryGateway({ [method]: failResult('network') })
    const { store } = await setup(gw)
    const result = await RUNS[name](store)
    expect(result.payload).toEqual({ kind: 'network' })
    expect(gw.calls[method]).toHaveLength(1)
  })

  it('renomear e excluir enviam o id', async () => {
    const { store, materialCategoryGateway } = await setup()
    await store.dispatch(renameMaterialCategory({ id: 'c1', input }))
    await store.dispatch(deleteMaterialCategory({ id: 'c2' }))
    expect(materialCategoryGateway.calls.rename).toEqual([{ id: 'c1', input }])
    expect(materialCategoryGateway.calls.remove).toEqual(['c2'])
  })
})

describe('403', () => {
  it.each(Object.keys(RUNS))('%s recarrega as permissões antes de rejeitar', async (name) => {
    const method: Method = name.startsWith('load')
      ? 'list'
      : name.startsWith('create')
        ? 'create'
        : name.startsWith('rename')
          ? 'rename'
          : 'remove'
    const gw = createFakeMaterialCategoryGateway({ [method]: failResult('forbidden') })
    const { store, gateway, actions } = await setup(gw)
    const before = gateway.calls.getIdentity.length
    const result = await RUNS[name](store)
    expect(result.payload).toEqual({ kind: 'forbidden' })
    expect(gateway.calls.getIdentity.length).toBe(before + 1)
    const types = actions.map((action) => action.type)
    expect(types.indexOf('identity/handleForbidden/pending')).toBeLessThan(
      types.indexOf(result.type),
    )
  })
})
