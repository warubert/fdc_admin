import { describe, expect, it } from 'vitest'
import {
  deferred,
  ok,
  twoTenantIdentity,
} from '../../identity/application/testing/fakeIdentityGateway'
import { handleForbidden, selectTenant } from '../../identity/application/thunks'
import {
  createMachine,
  loadMachine,
  loadMachinePage,
  setMachineStatus,
  updateMachine,
} from './machineThunks'
import {
  createFakeMachineGateway,
  failResult,
  okResult,
  paginate,
  machine,
  machines,
  MACHINE_ID,
  WORK_CENTER_ID,
} from './testing/fakeResourceGateways'
import type { Result } from './ports'
import { setupResourcesStore } from './testing/resourcesStore'

const setup = (gw = createFakeMachineGateway()) => setupResourcesStore({ machineGateway: gw })
const input = { name: 'Reta 1', code: 'RT1', workCenterId: WORK_CENTER_ID }

describe('consultas', () => {
  it('loadMachinePage envia página, deslocamento, filtro e o sinal do escopo', async () => {
    const all = machines(30)
    const gw = createFakeMachineGateway({ list: paginate(all) })
    const { store, requestScope } = await setup(gw)
    const result = await store.dispatch(
      loadMachinePage({ page: 2, status: 'inactive', workCenterId: WORK_CENTER_ID }),
    )
    expect(result.payload).toEqual(all.slice(25))
    expect(gw.calls.list[0]).toEqual([
      { limit: 25, offset: 25, status: 'inactive', workCenterId: WORK_CENTER_ID },
      requestScope.signal(),
    ])
  })

  it('loadMachine devolve o máquina', async () => {
    const gw = createFakeMachineGateway()
    const { store } = await setup(gw)
    const result = await store.dispatch(loadMachine({ id: MACHINE_ID }))
    expect(result.payload).toEqual(machine({ id: MACHINE_ID }))
    expect(gw.calls.get[0][0]).toBe(MACHINE_ID)
  })

  it('rejeita com o erro refinado do gateway', async () => {
    const { store } = await setup(createFakeMachineGateway({ get: failResult('not_found') }))
    const result = await store.dispatch(loadMachine({ id: MACHINE_ID }))
    expect(result.payload).toEqual({ kind: 'not_found' })
    expect(result.meta).toMatchObject({ discarded: false })
  })
})

describe('escritas', () => {
  it('enviam os dados uma vez e devolvem o resultado do servidor', async () => {
    const gw = createFakeMachineGateway()
    const { store } = await setup(gw)
    const created = await store.dispatch(createMachine(input))
    expect(createMachine.fulfilled.match(created)).toBe(true)
    await store.dispatch(updateMachine({ id: MACHINE_ID, input }))
    await store.dispatch(setMachineStatus({ id: MACHINE_ID, status: 'inactive' }))
    expect(gw.calls.create).toEqual([[input]])
    expect(gw.calls.update).toEqual([[MACHINE_ID, input]])
    expect(gw.calls.setStatus).toEqual([[MACHINE_ID, 'inactive']])
  })

  it('propaga o código refinado do conflito', async () => {
    const { store } = await setup(
      createFakeMachineGateway({ create: failResult('conflict', 'duplicate_code') }),
    )
    const result = await store.dispatch(createMachine(input))
    expect(result.payload).toEqual({ kind: 'conflict', reason: 'duplicate_code' })
  })

  it.each([
    ['create', (s: Store) => s.dispatch(createMachine(input))],
    ['update', (s: Store) => s.dispatch(updateMachine({ id: MACHINE_ID, input }))],
    [
      'setStatus',
      (s: Store) => s.dispatch(setMachineStatus({ id: MACHINE_ID, status: 'inactive' })),
    ],
  ] as const)('%s não repete depois de falha de rede', async (method, run) => {
    const gw = createFakeMachineGateway({ [method]: failResult('network') })
    const { store } = await setup(gw)
    const result = await run(store)
    expect(result.payload).toEqual({ kind: 'network' })
    expect(gw.calls[method]).toHaveLength(1)
  })
})

type Store = Awaited<ReturnType<typeof setup>>['store']
type Run = (store: Store) => Promise<{ type: string; payload?: unknown; meta: unknown }>

const RUNS: Record<string, [string, Run]> = {
  loadMachinePage: [
    'list',
    (s) => s.dispatch(loadMachinePage({ page: 1, status: null, workCenterId: null })),
  ],
  loadMachine: ['get', (s) => s.dispatch(loadMachine({ id: MACHINE_ID }))],
  createMachine: ['create', (s) => s.dispatch(createMachine(input))],
  updateMachine: ['update', (s) => s.dispatch(updateMachine({ id: MACHINE_ID, input }))],
  setMachineStatus: [
    'setStatus',
    (s) => s.dispatch(setMachineStatus({ id: MACHINE_ID, status: 'active' })),
  ],
}

describe('descarte na troca de loja', () => {
  it.each(Object.keys(RUNS))('%s descarta o resultado', async (name) => {
    const [method, run] = RUNS[name]
    const pending = deferred<Result<unknown>>()
    const gw = createFakeMachineGateway()
    gw.respond(method as never, (() => pending.promise) as never)
    const context = await setup(gw)
    context.gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    context.gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    await context.store.dispatch(handleForbidden())
    const running = run(context.store)
    await context.store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(okResult(undefined) as Result<unknown>)
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})

describe('403', () => {
  it.each(Object.keys(RUNS))('%s recarrega as permissões antes de rejeitar', async (name) => {
    const [method, run] = RUNS[name]
    const gw = createFakeMachineGateway({ [method]: failResult('forbidden') })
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
