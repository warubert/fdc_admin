import { describe, expect, it } from 'vitest'
import {
  deferred,
  ok,
  twoTenantIdentity,
} from '../../identity/application/testing/fakeIdentityGateway'
import { handleForbidden, selectTenant } from '../../identity/application/thunks'
import {
  createJobFunction,
  loadJobFunctionIndex,
  loadJobFunctionPage,
  setJobFunctionStatus,
  updateJobFunction,
} from './jobFunctionThunks'
import {
  createFakeJobFunctionGateway,
  failResult,
  JOB_FUNCTION_ID,
  jobFunctions,
  okResult,
  paginate,
} from './testing/fakeResourceGateways'
import type { Result } from './ports'
import { setupResourcesStore } from './testing/resourcesStore'

const setup = (gw = createFakeJobFunctionGateway()) =>
  setupResourcesStore({ jobFunctionGateway: gw })
const input = { name: 'Costureira' }

describe('consultas', () => {
  it('loadJobFunctionPage envia página, deslocamento, filtro e o sinal do escopo', async () => {
    const all = jobFunctions(30)
    const gw = createFakeJobFunctionGateway({ list: paginate(all) })
    const { store, requestScope } = await setup(gw)
    const result = await store.dispatch(loadJobFunctionPage({ page: 2, status: 'active' }))
    expect(result.payload).toEqual(all.slice(25))
    expect(gw.calls.list[0]).toEqual([
      { limit: 25, offset: 25, status: 'active' },
      requestScope.signal(),
    ])
  })

  it.each([
    [0, 1, false],
    [100, 2, false],
    [250, 3, false],
    [1_050, 10, true],
  ])('índice com %i funções faz %i consultas (truncated=%s)', async (total, calls, truncated) => {
    const gw = createFakeJobFunctionGateway({ list: paginate(jobFunctions(total)) })
    const { store } = await setup(gw)
    const result = await store.dispatch(loadJobFunctionIndex())
    const payload = result.payload as { items: unknown[]; truncated: boolean }
    expect(payload.items).toHaveLength(Math.min(total, 1_000))
    expect(payload.truncated).toBe(truncated)
    expect(gw.calls.list).toHaveLength(calls)
    expect(gw.calls.list.every(([page]) => page.limit === 100 && page.status === null)).toBe(true)
  })

  it('índice rejeita no primeiro erro', async () => {
    const all = jobFunctions(250)
    const gw = createFakeJobFunctionGateway({
      list: (page) => (page.offset === 100 ? failResult('network') : paginate(all)(page)),
    })
    const { store } = await setup(gw)
    const result = await store.dispatch(loadJobFunctionIndex())
    expect(result.payload).toEqual({ kind: 'network' })
    expect(gw.calls.list).toHaveLength(2)
  })
})

describe('escritas', () => {
  it('enviam os dados uma vez e devolvem o resultado do servidor', async () => {
    const gw = createFakeJobFunctionGateway()
    const { store } = await setup(gw)
    expect(createJobFunction.fulfilled.match(await store.dispatch(createJobFunction(input)))).toBe(
      true,
    )
    await store.dispatch(updateJobFunction({ id: JOB_FUNCTION_ID, input }))
    await store.dispatch(setJobFunctionStatus({ id: JOB_FUNCTION_ID, status: 'inactive' }))
    expect(gw.calls.create).toEqual([[input]])
    expect(gw.calls.update).toEqual([[JOB_FUNCTION_ID, input]])
    expect(gw.calls.setStatus).toEqual([[JOB_FUNCTION_ID, 'inactive']])
  })

  it('propaga duplicate_name', async () => {
    const { store } = await setup(
      createFakeJobFunctionGateway({ create: failResult('conflict', 'duplicate_name') }),
    )
    const result = await store.dispatch(createJobFunction(input))
    expect(result.payload).toEqual({ kind: 'conflict', reason: 'duplicate_name' })
  })

  it.each(['create', 'update', 'setStatus'] as const)(
    '%s não repete depois de falha de rede',
    async (method) => {
      const gw = createFakeJobFunctionGateway({ [method]: failResult('network') })
      const { store } = await setup(gw)
      await RUNS[
        method === 'create'
          ? 'createJobFunction'
          : method === 'update'
            ? 'updateJobFunction'
            : 'setJobFunctionStatus'
      ][1](store)
      expect(gw.calls[method]).toHaveLength(1)
    },
  )
})

type Store = Awaited<ReturnType<typeof setup>>['store']
type Run = (store: Store) => Promise<{ type: string; payload?: unknown; meta: unknown }>

const RUNS: Record<string, [string, Run]> = {
  loadJobFunctionPage: ['list', (s) => s.dispatch(loadJobFunctionPage({ page: 1, status: null }))],
  loadJobFunctionIndex: ['list', (s) => s.dispatch(loadJobFunctionIndex())],
  createJobFunction: ['create', (s) => s.dispatch(createJobFunction(input))],
  updateJobFunction: [
    'update',
    (s) => s.dispatch(updateJobFunction({ id: JOB_FUNCTION_ID, input })),
  ],
  setJobFunctionStatus: [
    'setStatus',
    (s) => s.dispatch(setJobFunctionStatus({ id: JOB_FUNCTION_ID, status: 'active' })),
  ],
}

describe('descarte na troca de loja', () => {
  it.each(Object.keys(RUNS))('%s descarta o resultado', async (name) => {
    const [method, run] = RUNS[name]
    const pending = deferred<Result<unknown>>()
    const gw = createFakeJobFunctionGateway()
    gw.respond(method as never, (() => pending.promise) as never)
    const context = await setup(gw)
    context.gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    context.gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    await context.store.dispatch(handleForbidden())
    const running = run(context.store)
    await context.store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(okResult([]) as Result<unknown>)
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})

describe('403', () => {
  it.each(Object.keys(RUNS))('%s recarrega as permissões antes de rejeitar', async (name) => {
    const [method, run] = RUNS[name]
    const gw = createFakeJobFunctionGateway({ [method]: failResult('forbidden') })
    const { store, gateway } = await setup(gw)
    const before = gateway.calls.getIdentity.length
    const result = await run(store)
    expect(result.payload).toEqual({ kind: 'forbidden' })
    expect(gateway.calls.getIdentity.length).toBe(before + 1)
  })
})
