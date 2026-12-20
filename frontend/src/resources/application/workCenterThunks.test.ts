import { describe, expect, it } from 'vitest'
import {
  deferred,
  ok,
  twoTenantIdentity,
} from '../../identity/application/testing/fakeIdentityGateway'
import { handleForbidden, selectTenant } from '../../identity/application/thunks'
import {
  createWorkCenter,
  loadWorkCenter,
  loadWorkCenterIndex,
  loadWorkCenterPage,
  setWorkCenterStatus,
  updateWorkCenter,
} from './workCenterThunks'
import {
  createFakeWorkCenterGateway,
  failResult,
  okResult,
  paginate,
  workCenter,
  workCenters,
  WORK_CENTER_ID,
} from './testing/fakeResourceGateways'
import type { Result } from './ports'
import { setupResourcesStore } from './testing/resourcesStore'

const setup = (gw = createFakeWorkCenterGateway()) => setupResourcesStore({ workCenterGateway: gw })
const input = { name: 'Costura', code: 'COST', description: null }

describe('consultas', () => {
  it('loadWorkCenterPage envia página, deslocamento, filtro e o sinal do escopo', async () => {
    const all = workCenters(30)
    const gw = createFakeWorkCenterGateway({ list: paginate(all) })
    const { store, requestScope } = await setup(gw)
    const result = await store.dispatch(loadWorkCenterPage({ page: 2, status: 'inactive' }))
    expect(result.payload).toEqual(all.slice(25))
    expect(gw.calls.list[0]).toEqual([
      { limit: 25, offset: 25, status: 'inactive' },
      requestScope.signal(),
    ])
  })

  it('loadWorkCenter devolve o centro', async () => {
    const gw = createFakeWorkCenterGateway()
    const { store } = await setup(gw)
    const result = await store.dispatch(loadWorkCenter({ id: WORK_CENTER_ID }))
    expect(result.payload).toEqual(workCenter({ id: WORK_CENTER_ID }))
    expect(gw.calls.get[0][0]).toBe(WORK_CENTER_ID)
  })

  it('rejeita com o erro refinado do gateway', async () => {
    const { store } = await setup(createFakeWorkCenterGateway({ get: failResult('not_found') }))
    const result = await store.dispatch(loadWorkCenter({ id: WORK_CENTER_ID }))
    expect(result.payload).toEqual({ kind: 'not_found' })
    expect(result.meta).toMatchObject({ discarded: false })
  })
})

describe('loadWorkCenterIndex', () => {
  it.each([
    [0, 1, false],
    [100, 2, false],
    [250, 3, false],
    [1_050, 10, true],
  ])('com %i centros faz %i consultas (truncated=%s)', async (total, calls, truncated) => {
    const gw = createFakeWorkCenterGateway({ list: paginate(workCenters(total)) })
    const { store, requestScope } = await setup(gw)
    const result = await store.dispatch(loadWorkCenterIndex())
    const payload = result.payload as { items: unknown[]; truncated: boolean }
    expect(payload.items).toHaveLength(Math.min(total, 1_000))
    expect(payload.truncated).toBe(truncated)
    expect(gw.calls.list).toHaveLength(calls)
    expect(gw.calls.list.every(([page]) => page.limit === 100 && page.status === null)).toBe(true)
    expect(gw.calls.list[0][1]).toBe(requestScope.signal())
  })

  it('rejeita no primeiro erro', async () => {
    const all = workCenters(250)
    const gw = createFakeWorkCenterGateway({
      list: (page) => (page.offset === 100 ? failResult('network') : paginate(all)(page)),
    })
    const { store } = await setup(gw)
    const result = await store.dispatch(loadWorkCenterIndex())
    expect(result.payload).toEqual({ kind: 'network' })
    expect(gw.calls.list).toHaveLength(2)
  })
})

describe('escritas', () => {
  it('enviam os dados uma vez e devolvem o resultado do servidor', async () => {
    const gw = createFakeWorkCenterGateway()
    const { store } = await setup(gw)
    const created = await store.dispatch(createWorkCenter(input))
    expect(createWorkCenter.fulfilled.match(created)).toBe(true)
    await store.dispatch(updateWorkCenter({ id: WORK_CENTER_ID, input }))
    await store.dispatch(setWorkCenterStatus({ id: WORK_CENTER_ID, status: 'inactive' }))
    expect(gw.calls.create).toEqual([[input]])
    expect(gw.calls.update).toEqual([[WORK_CENTER_ID, input]])
    expect(gw.calls.setStatus).toEqual([[WORK_CENTER_ID, 'inactive']])
  })

  it('propaga o código refinado do conflito', async () => {
    const { store } = await setup(
      createFakeWorkCenterGateway({ create: failResult('conflict', 'duplicate_code') }),
    )
    const result = await store.dispatch(createWorkCenter(input))
    expect(result.payload).toEqual({ kind: 'conflict', reason: 'duplicate_code' })
  })

  it.each([
    ['create', (s: Store) => s.dispatch(createWorkCenter(input))],
    ['update', (s: Store) => s.dispatch(updateWorkCenter({ id: WORK_CENTER_ID, input }))],
    [
      'setStatus',
      (s: Store) => s.dispatch(setWorkCenterStatus({ id: WORK_CENTER_ID, status: 'inactive' })),
    ],
  ] as const)('%s não repete depois de falha de rede', async (method, run) => {
    const gw = createFakeWorkCenterGateway({ [method]: failResult('network') })
    const { store } = await setup(gw)
    const result = await run(store)
    expect(result.payload).toEqual({ kind: 'network' })
    expect(gw.calls[method]).toHaveLength(1)
  })
})

type Store = Awaited<ReturnType<typeof setup>>['store']
type Run = (store: Store) => Promise<{ type: string; payload?: unknown; meta: unknown }>

const RUNS: Record<string, [string, Run]> = {
  loadWorkCenterIndex: ['list', (s) => s.dispatch(loadWorkCenterIndex())],
  loadWorkCenterPage: ['list', (s) => s.dispatch(loadWorkCenterPage({ page: 1, status: null }))],
  loadWorkCenter: ['get', (s) => s.dispatch(loadWorkCenter({ id: WORK_CENTER_ID }))],
  createWorkCenter: ['create', (s) => s.dispatch(createWorkCenter(input))],
  updateWorkCenter: ['update', (s) => s.dispatch(updateWorkCenter({ id: WORK_CENTER_ID, input }))],
  setWorkCenterStatus: [
    'setStatus',
    (s) => s.dispatch(setWorkCenterStatus({ id: WORK_CENTER_ID, status: 'active' })),
  ],
}

describe('descarte na troca de loja', () => {
  it.each(Object.keys(RUNS))('%s descarta o resultado', async (name) => {
    const [method, run] = RUNS[name]
    const pending = deferred<Result<unknown>>()
    const gw = createFakeWorkCenterGateway()
    gw.respond(method as never, (() => pending.promise) as never)
    const context = await setup(gw)
    context.gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    context.gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    await context.store.dispatch(handleForbidden())
    const running = run(context.store)
    await context.store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(okResult(method === 'list' ? [] : undefined) as Result<unknown>)
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})

describe('403', () => {
  it.each(Object.keys(RUNS))('%s recarrega as permissões antes de rejeitar', async (name) => {
    const [method, run] = RUNS[name]
    const gw = createFakeWorkCenterGateway({ [method]: failResult('forbidden') })
    const { store, gateway, actions } = await setup(gw)
    const before = gateway.calls.getIdentity.length
    const result = await run(store)
    expect(result.payload).toEqual({ kind: 'forbidden' })
    expect(gateway.calls.getIdentity.length).toBe(before + 1)
    const types = actions.map((action) => action.type)
    expect(types.indexOf('identity/handleForbidden/pending')).toBeLessThan(
      types.indexOf(result.type),
    )
  })
})
