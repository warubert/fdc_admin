import { describe, expect, it } from 'vitest'
import {
  deferred,
  ok,
  twoTenantIdentity,
} from '../../identity/application/testing/fakeIdentityGateway'
import { handleForbidden, selectTenant } from '../../identity/application/thunks'
import type { RateOwner } from '../domain/rate'
import { nextRateIntent } from '../domain/rateIntent'
import {
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  failResult,
  laborRate,
  machineRate,
  MACHINE_ID,
  okResult,
  paginate,
  RATE_ID,
  TODAY,
  WORK_CENTER_ID,
} from './testing/fakeResourceGateways'
import { setupResourcesStore } from './testing/resourcesStore'
import {
  addRate,
  cancelRate,
  issueRateIdempotencyKey,
  loadEffectiveRate,
  readUtcToday,
  loadRateHistory,
} from './rateThunks'
import type { Result } from './ports'

const owner: RateOwner = { kind: 'work_center', id: WORK_CENTER_ID }
const setup = (gw = createFakeWorkCenterGateway()) => setupResourcesStore({ workCenterGateway: gw })
const rates = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    laborRate({ id: `r-${index + 1}`, effectiveFrom: '2026-01-01' }),
  )
const machineOwner: RateOwner = { kind: 'machine', id: MACHINE_ID }
const machineIntent = nextRateIntent(
  null,
  machineOwner,
  {
    depreciationPerHour: '1.2',
    energyPerHour: '0.35',
    maintenancePerHour: '0.45',
    effectiveFrom: '2026-12-20',
  },
  () => 'chave-m',
)
const intent = nextRateIntent(
  null,
  owner,
  { hourlyRate: '25.5', effectiveFrom: '2026-12-20' },
  () => 'chave-x',
)

describe('loadRateHistory', () => {
  it('carrega páginas de 100 até uma página incompleta', async () => {
    const all = rates(250)
    const gw = createFakeWorkCenterGateway({ listLaborRates: (_id, page) => paginate(all)(page) })
    const { store, requestScope } = await setup(gw)
    const result = await store.dispatch(loadRateHistory(owner))
    expect(result.payload).toEqual({ rates: all, truncated: false })
    expect(gw.calls.listLaborRates.map(([id, page]) => [id, page.limit, page.offset])).toEqual([
      [WORK_CENTER_ID, 100, 0],
      [WORK_CENTER_ID, 100, 100],
      [WORK_CENTER_ID, 100, 200],
    ])
    expect(gw.calls.listLaborRates[0][2]).toBe(requestScope.signal())
  })

  it('uma página completa seguida de página vazia termina sem aviso', async () => {
    const gw = createFakeWorkCenterGateway({
      listLaborRates: (_id, page) => paginate(rates(100))(page),
    })
    const { store } = await setup(gw)
    const result = await store.dispatch(loadRateHistory(owner))
    expect(result.payload).toMatchObject({ truncated: false })
    expect(gw.calls.listLaborRates).toHaveLength(2)
  })

  it('para no teto de 10 páginas e avisa que o histórico foi truncado', async () => {
    const gw = createFakeWorkCenterGateway({
      listLaborRates: (_id, page) => paginate(rates(5000))(page),
    })
    const { store } = await setup(gw)
    const result = (await store.dispatch(loadRateHistory(owner))) as {
      payload: { rates: unknown[]; truncated: boolean }
    }
    expect(gw.calls.listLaborRates).toHaveLength(10)
    expect(result.payload.rates).toHaveLength(1000)
    expect(result.payload.truncated).toBe(true)
  })

  it('falha em qualquer página rejeita com o erro', async () => {
    let call = 0
    const gw = createFakeWorkCenterGateway({
      listLaborRates: () => (call++ === 0 ? okResult(rates(100)) : failResult('unavailable')),
    })
    const { store } = await setup(gw)
    const result = await store.dispatch(loadRateHistory(owner))
    expect(result.payload).toEqual({ kind: 'unavailable' })
  })

  it('dono de máquina usa o gateway de máquinas e o limite de 100 por página', async () => {
    const gw = createFakeMachineGateway({
      listMachineRates: okResult([machineRate({ id: 'x1' })]),
    })
    const { store, requestScope } = await setupResourcesStore({ machineGateway: gw })
    const result = await store.dispatch(loadRateHistory(machineOwner))
    expect(result.payload).toEqual({ rates: [machineRate({ id: 'x1' })], truncated: false })
    expect(gw.calls.listMachineRates[0]).toEqual([
      MACHINE_ID,
      { limit: 100, offset: 0 },
      requestScope.signal(),
    ])
  })
})

describe('loadEffectiveRate', () => {
  it('consulta a data UTC informada com o sinal do escopo', async () => {
    const gw = createFakeWorkCenterGateway()
    const { store, requestScope } = await setup(gw)
    const result = await store.dispatch(loadEffectiveRate({ owner, date: TODAY }))
    expect(result.payload).toEqual({ date: TODAY, rate: null })
    expect(gw.calls.getEffectiveLaborRate[0]).toEqual([
      WORK_CENTER_ID,
      TODAY,
      requestScope.signal(),
    ])
  })
})

describe('addRate', () => {
  it('envia uma vez com a chave e o pedido da intenção', async () => {
    const gw = createFakeWorkCenterGateway()
    const { store } = await setup(gw)
    const result = await store.dispatch(addRate({ owner, intent }))
    expect(addRate.fulfilled.match(result)).toBe(true)
    expect(gw.calls.addLaborRate).toEqual([[WORK_CENTER_ID, 'chave-x', intent.request]])
  })

  it('propaga o conflito refinado', async () => {
    const gw = createFakeWorkCenterGateway({
      addLaborRate: failResult('conflict', 'rate_before_today'),
    })
    const { store } = await setup(gw)
    const result = await store.dispatch(addRate({ owner, intent }))
    expect(result.payload).toEqual({ kind: 'conflict', reason: 'rate_before_today' })
  })

  it.each(['network', 'unexpected', 'unauthorized'] as const)(
    'não repete a escrita após %s',
    async (kind) => {
      const gw = createFakeWorkCenterGateway({ addLaborRate: failResult(kind) })
      const { store } = await setup(gw)
      const result = await store.dispatch(addRate({ owner, intent }))
      expect(result.payload).toEqual({ kind })
      expect(gw.calls.addLaborRate).toHaveLength(1)
    },
  )

  it('dono de máquina envia a chave e os componentes ao gateway de máquinas', async () => {
    const gw = createFakeWorkCenterGateway()
    const machines = createFakeMachineGateway()
    const { store } = await setupResourcesStore({ workCenterGateway: gw, machineGateway: machines })
    const result = await store.dispatch(addRate({ owner: machineOwner, intent: machineIntent }))
    expect(addRate.fulfilled.match(result)).toBe(true)
    expect(machines.calls.addMachineRate).toEqual([[MACHINE_ID, 'chave-m', machineIntent.request]])
    expect(gw.calls.addLaborRate).toHaveLength(0)
  })

  it('dono de máquina não repete a escrita após falha de rede', async () => {
    const machines = createFakeMachineGateway({ addMachineRate: failResult('network') })
    const { store } = await setupResourcesStore({ machineGateway: machines })
    const result = await store.dispatch(addRate({ owner: machineOwner, intent: machineIntent }))
    expect(result.payload).toEqual({ kind: 'network' })
    expect(machines.calls.addMachineRate).toHaveLength(1)
  })
})

describe('taxa vigente e cancelamento de máquina', () => {
  it('loadEffectiveRate de máquina consulta a data UTC', async () => {
    const machines = createFakeMachineGateway()
    const { store, requestScope } = await setupResourcesStore({ machineGateway: machines })
    const result = await store.dispatch(loadEffectiveRate({ owner: machineOwner, date: TODAY }))
    expect(result.payload).toEqual({ date: TODAY, rate: null })
    expect(machines.calls.getEffectiveMachineRate[0]).toEqual([
      MACHINE_ID,
      TODAY,
      requestScope.signal(),
    ])
  })

  it('cancelRate de máquina cancela uma vez e propaga rate_already_effective', async () => {
    const machines = createFakeMachineGateway()
    const { store } = await setupResourcesStore({ machineGateway: machines })
    await store.dispatch(cancelRate({ owner: machineOwner, rateId: RATE_ID }))
    expect(machines.calls.cancelMachineRate).toEqual([[MACHINE_ID, RATE_ID]])
    machines.respond('cancelMachineRate', failResult('conflict', 'rate_already_effective'))
    const result = await store.dispatch(cancelRate({ owner: machineOwner, rateId: RATE_ID }))
    expect(result.payload).toEqual({ kind: 'conflict', reason: 'rate_already_effective' })
  })
})

describe('cancelRate', () => {
  it('cancela a taxa do dono, uma vez', async () => {
    const gw = createFakeWorkCenterGateway()
    const { store } = await setup(gw)
    const result = await store.dispatch(cancelRate({ owner, rateId: RATE_ID }))
    expect(cancelRate.fulfilled.match(result)).toBe(true)
    expect(gw.calls.cancelLaborRate).toEqual([[WORK_CENTER_ID, RATE_ID]])
  })

  it('propaga rate_already_effective', async () => {
    const gw = createFakeWorkCenterGateway({
      cancelLaborRate: failResult('conflict', 'rate_already_effective'),
    })
    const { store } = await setup(gw)
    const result = await store.dispatch(cancelRate({ owner, rateId: RATE_ID }))
    expect(result.payload).toEqual({ kind: 'conflict', reason: 'rate_already_effective' })
  })
})

describe('issueRateIdempotencyKey', () => {
  it('usa newIdempotencyKey do store', async () => {
    const { store } = await setupResourcesStore({ newIdempotencyKey: () => 'chave-fixa' })
    expect(store.dispatch(issueRateIdempotencyKey())).toBe('chave-fixa')
  })
})

type Store = Awaited<ReturnType<typeof setup>>['store']
type Run = (store: Store) => Promise<{ type: string; payload?: unknown; meta: unknown }>
const RUNS: Record<string, [string, Run]> = {
  loadRateHistory: ['listLaborRates', (s) => s.dispatch(loadRateHistory(owner))],
  loadEffectiveRate: [
    'getEffectiveLaborRate',
    (s) => s.dispatch(loadEffectiveRate({ owner, date: TODAY })),
  ],
  addRate: ['addLaborRate', (s) => s.dispatch(addRate({ owner, intent }))],
  cancelRate: ['cancelLaborRate', (s) => s.dispatch(cancelRate({ owner, rateId: RATE_ID }))],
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
    pending.resolve(okResult(method === 'listLaborRates' ? [] : undefined) as Result<unknown>)
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})

describe('readUtcToday', () => {
  it('é a data UTC do relógio do store', async () => {
    const { store } = await setup()
    expect(store.dispatch(readUtcToday())).toBe(TODAY)
  })
})
