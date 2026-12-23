import { describe, expect, it } from 'vitest'
import {
  deferred,
  ok,
  twoTenantIdentity,
} from '../../identity/application/testing/fakeIdentityGateway'
import { handleForbidden, selectTenant } from '../../identity/application/thunks'
import {
  cancelOverheadRate,
  createOverheadRate,
  issueOverheadIdempotencyKey,
} from './overheadRateThunks'
import { loadEffectiveOverheadRate, loadOverheadRatePage } from './overheadRateThunks'
import { setupCostingStore } from './testing/costingStore'
import {
  effectiveOverheadRate,
  overheadRate,
  overheadRates,
  REFERENCE_DATE,
} from './testing/costingFixtures'
import {
  createFakeOverheadRateGateway,
  failResult,
  okResult,
  paginate,
} from './testing/fakeOverheadRateGateway'
import type { Result } from './ports'

const setup = (overheadRateGateway = createFakeOverheadRateGateway()) =>
  setupCostingStore({ overheadRateGateway })

const request = { hourly_rate: '12.5', effective_from: '2027-01-01' }

describe('consultas', () => {
  it('loadOverheadRatePage envia página de 25, deslocamento e o sinal do escopo', async () => {
    const all = overheadRates(30)
    const gw = createFakeOverheadRateGateway({ listOverheadRates: paginate(all) })
    const { store } = await setup(gw)
    const result = await store.dispatch(loadOverheadRatePage({ page: 2 }))
    expect(result.payload).toEqual(all.slice(25))
    expect(gw.calls.listOverheadRates[0][0]).toEqual({ limit: 25, offset: 25 })
    expect(gw.calls.listOverheadRates[0][1]).toBeInstanceOf(AbortSignal)
    const state = store.getState().overheadRates.history
    expect(state.status).toBe('ready')
    expect(state.value).toEqual({ page: 2, items: all.slice(25), hasNext: false })
  })

  it('hasNext só com a página cheia', async () => {
    const gw = createFakeOverheadRateGateway({ listOverheadRates: paginate(overheadRates(40)) })
    const { store } = await setup(gw)
    await store.dispatch(loadOverheadRatePage({ page: 1 }))
    expect(store.getState().overheadRates.history.value?.hasNext).toBe(true)
  })

  it('loadEffectiveOverheadRate guarda a taxa vigente e a data do servidor', async () => {
    const effective = effectiveOverheadRate(overheadRate(), REFERENCE_DATE)
    const gw = createFakeOverheadRateGateway({ getEffectiveOverheadRate: okResult(effective) })
    const { store } = await setup(gw)
    await store.dispatch(loadEffectiveOverheadRate())
    expect(store.getState().overheadRates.effective).toMatchObject({
      status: 'ready',
      value: effective,
    })
    expect(gw.calls.getEffectiveOverheadRate[0][0]).toBeInstanceOf(AbortSignal)
  })

  it('falha guarda o erro e mantém o valor anterior', async () => {
    const gw = createFakeOverheadRateGateway({ listOverheadRates: paginate(overheadRates(2)) })
    const { store } = await setup(gw)
    await store.dispatch(loadOverheadRatePage({ page: 1 }))
    gw.respond('listOverheadRates', failResult('unavailable'))
    const result = await store.dispatch(loadOverheadRatePage({ page: 1 }))
    expect(result.payload).toEqual({ kind: 'unavailable' })
    expect(store.getState().overheadRates.history).toMatchObject({
      status: 'failed',
      error: { kind: 'unavailable' },
    })
  })

  it('só a última requisição vale', async () => {
    const first = deferred<Result<ReturnType<typeof overheadRates>>>()
    const gw = createFakeOverheadRateGateway()
    gw.respond('listOverheadRates', (() => first.promise) as never)
    const { store } = await setup(gw)
    const slow = store.dispatch(loadOverheadRatePage({ page: 1 }))
    gw.respond('listOverheadRates', okResult(overheadRates(1)))
    await store.dispatch(loadOverheadRatePage({ page: 1 }))
    first.resolve(okResult(overheadRates(3)))
    await slow
    expect(store.getState().overheadRates.history.value?.items).toHaveLength(1)
  })
})

describe('escritas', () => {
  it('createOverheadRate envia a chave e o corpo uma vez e invalida as consultas', async () => {
    const gw = createFakeOverheadRateGateway({ listOverheadRates: paginate(overheadRates(2)) })
    const { store } = await setup(gw)
    await store.dispatch(loadOverheadRatePage({ page: 1 }))
    await store.dispatch(loadEffectiveOverheadRate())
    const result = await store.dispatch(createOverheadRate({ idempotencyKey: 'k1', request }))
    expect(createOverheadRate.fulfilled.match(result)).toBe(true)
    expect(gw.calls.createOverheadRate).toEqual([['k1', request]])
    const { history, effective } = store.getState().overheadRates
    expect(history.status).toBe('idle')
    expect(effective.status).toBe('idle')
  })

  it('cancelOverheadRate envia só o id (sem chave) e invalida as consultas', async () => {
    const gw = createFakeOverheadRateGateway()
    const { store } = await setup(gw)
    await store.dispatch(loadOverheadRatePage({ page: 1 }))
    const result = await store.dispatch(cancelOverheadRate({ rateId: 'r1' }))
    expect(cancelOverheadRate.fulfilled.match(result)).toBe(true)
    expect(gw.calls.cancelOverheadRate).toEqual([['r1']])
    expect(store.getState().overheadRates.history.status).toBe('idle')
  })

  it('propaga o código refinado e não invalida nada na recusa', async () => {
    const gw = createFakeOverheadRateGateway({
      createOverheadRate: failResult('conflict', 'rate_before_today'),
    })
    const { store } = await setup(gw)
    await store.dispatch(loadOverheadRatePage({ page: 1 }))
    const result = await store.dispatch(createOverheadRate({ idempotencyKey: 'k', request }))
    expect(result.payload).toEqual({ kind: 'conflict', code: 'rate_before_today' })
    expect(store.getState().overheadRates.history.status).toBe('ready')
  })

  it.each([
    [
      'createOverheadRate',
      (s: Store) => s.dispatch(createOverheadRate({ idempotencyKey: 'k', request })),
    ],
    ['cancelOverheadRate', (s: Store) => s.dispatch(cancelOverheadRate({ rateId: 'r' }))],
  ] as const)('%s não repete depois de falha de rede', async (method, run) => {
    const gw = createFakeOverheadRateGateway({ [method]: failResult('network') })
    const { store } = await setup(gw)
    const result = await run(store)
    expect(result.payload).toEqual({ kind: 'network' })
    expect(gw.calls[method]).toHaveLength(1)
  })

  it('issueOverheadIdempotencyKey usa o gerador injetado', async () => {
    const { store } = await setupCostingStore({ newIdempotencyKey: () => 'chave-fixa' })
    expect(store.dispatch(issueOverheadIdempotencyKey())).toBe('chave-fixa')
  })
})

type Store = Awaited<ReturnType<typeof setup>>['store']

describe('descarte na troca de loja', () => {
  it('a resposta tardia de uma consulta não entra no estado da nova loja', async () => {
    const pending = deferred<Result<ReturnType<typeof overheadRates>>>()
    const gw = createFakeOverheadRateGateway()
    gw.respond('listOverheadRates', (() => pending.promise) as never)
    const context = await setup(gw)
    context.gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    context.gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    await context.store.dispatch(handleForbidden())
    const running = context.store.dispatch(loadOverheadRatePage({ page: 1 }))
    await context.store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(okResult(overheadRates(2)))
    const result = await running
    expect(result.meta).toMatchObject({ discarded: true })
    expect(context.store.getState().overheadRates.history).toEqual({ status: 'idle' })
  })
})
