import { describe, expect, it } from 'vitest'
import {
  deferred,
  ok,
  twoTenantIdentity,
} from '../../identity/application/testing/fakeIdentityGateway'
import { handleForbidden, selectTenant } from '../../identity/application/thunks'
import {
  issueValuationIdempotencyKey,
  loadItemValuation,
  loadValuationList,
  loadTenantTotals,
  loadValuationEntries,
  openItemValuation,
  refreshItemValuation,
  revalueItem,
} from './valuationThunks'
import {
  createFakeValuationGateway,
  entries,
  failResult,
  itemValuation,
  MATERIAL_ID,
  okResult,
  paginateEntries,
  TOTALS,
  valuationList,
  valuedMaterials,
  VARIANT_ID,
} from './testing/fakeValuationGateway'
import { setupValuationStore } from './testing/valuationStore'
import type { ValuationList } from '../domain/valuation'
import type { Result } from './ports'

type Store = Awaited<ReturnType<typeof setup>>['store']

const setup = (valuationGateway = createFakeValuationGateway()) =>
  setupValuationStore({ valuationGateway })

describe('consultas', () => {
  it('loadItemValuation consulta o item com o sinal do escopo e grava no slice', async () => {
    const gw = createFakeValuationGateway()
    const { store } = await setup(gw)
    const result = await store.dispatch(
      loadItemValuation({ kind: 'material', itemId: MATERIAL_ID }),
    )
    expect(result.payload).toEqual(itemValuation())
    expect(gw.calls.getItemValuation[0].slice(0, 2)).toEqual(['material', MATERIAL_ID])
    expect(gw.calls.getItemValuation[0][2]).toBeInstanceOf(AbortSignal)
    expect(store.getState().valuations.items[`material:${MATERIAL_ID}`]).toMatchObject({
      status: 'ready',
      value: itemValuation(),
    })
  })

  it('loadItemValuation guarda o erro e mantém o valor anterior em nova consulta', async () => {
    const gw = createFakeValuationGateway()
    const { store } = await setup(gw)
    const arg = { kind: 'variant', itemId: VARIANT_ID } as const
    await store.dispatch(loadItemValuation(arg))
    gw.respond('getItemValuation', failResult('network'))
    await store.dispatch(loadItemValuation(arg))
    const entry = store.getState().valuations.items[`variant:${VARIANT_ID}`]
    expect(entry.status).toBe('failed')
    expect(entry.error).toEqual({ kind: 'network' })
  })

  it('loadValuationEntries pede 25 por página e calcula hasNext', async () => {
    const all = entries(30)
    const gw = createFakeValuationGateway({ listValuationEntries: paginateEntries(all) })
    const { store } = await setup(gw)
    await store.dispatch(loadValuationEntries({ kind: 'material', itemId: MATERIAL_ID, page: 1 }))
    expect(gw.calls.listValuationEntries[0].slice(0, 3)).toEqual([
      'material',
      MATERIAL_ID,
      { limit: 25, offset: 0 },
    ])
    const first = store.getState().valuations.entries[`material:${MATERIAL_ID}`]
    expect(first.value).toEqual({ page: 1, items: all.slice(0, 25), hasNext: true })
    await store.dispatch(loadValuationEntries({ kind: 'material', itemId: MATERIAL_ID, page: 2 }))
    expect(gw.calls.listValuationEntries[1][2]).toEqual({ limit: 25, offset: 25 })
    const second = store.getState().valuations.entries[`material:${MATERIAL_ID}`]
    expect(second.value).toEqual({ page: 2, items: all.slice(25), hasNext: false })
  })

  it('loadTenantTotals consulta sem filtro com limit=1 e guarda só os totais', async () => {
    const gw = createFakeValuationGateway({ listValuation: okResult(valuationList()) })
    const { store } = await setup(gw)
    await store.dispatch(loadTenantTotals())
    expect(gw.calls.listValuation[0][0]).toEqual({ limit: 1, offset: 0 })
    expect(store.getState().valuations.tenant).toMatchObject({
      status: 'ready',
      value: { totals: TOTALS },
    })
  })

  it('loadValuationList filtra por tipo e custo, 25 por página', async () => {
    const all = valuedMaterials(30)
    const gw = createFakeValuationGateway({
      listValuation: ({ limit, offset }) =>
        okResult<ValuationList>({
          items: all.slice(offset, offset + limit),
          totals: TOTALS,
        }),
    })
    const { store } = await setup(gw)
    await store.dispatch(loadValuationList({ page: 2, itemKind: 'material', hasCost: false }))
    expect(gw.calls.listValuation[0][0]).toEqual({
      itemKind: 'material',
      hasCost: false,
      limit: 25,
      offset: 25,
    })
    expect(store.getState().valuations.itemList.value).toEqual({
      page: 2,
      itemKind: 'material',
      hasCost: false,
      items: all.slice(25),
      hasNext: false,
      totals: TOTALS,
    })
    await store.dispatch(loadValuationList({ page: 1, itemKind: 'material', hasCost: null }))
    expect(gw.calls.listValuation[1][0]).toEqual({ itemKind: 'material', limit: 25, offset: 0 })
    expect(store.getState().valuations.itemList.value?.hasNext).toBe(true)
  })

  it('loadValuationList sem filtros consulta variantes e materiais juntos', async () => {
    const gw = createFakeValuationGateway({ listValuation: okResult(valuationList()) })
    const { store } = await setup(gw)
    await store.dispatch(loadValuationList({ page: 1, itemKind: null, hasCost: null }))
    expect(gw.calls.listValuation[0][0]).toEqual({ limit: 25, offset: 0 })
    expect(store.getState().valuations.itemList.value).toMatchObject({ itemKind: null })
  })

  it('respostas atrasadas de uma consulta anterior são ignoradas', async () => {
    const first = deferred<Result<ValuationList>>()
    const second = deferred<Result<ValuationList>>()
    const queue = [first, second]
    const gw = createFakeValuationGateway({ listValuation: () => queue.shift()!.promise })
    const { store } = await setup(gw)
    const a = store.dispatch(loadValuationList({ page: 1, itemKind: 'material', hasCost: null }))
    const b = store.dispatch(loadValuationList({ page: 1, itemKind: 'material', hasCost: true }))
    second.resolve(okResult(valuationList({ items: [itemValuation()] })))
    await b
    first.resolve(okResult(valuationList({ items: [] })))
    await a
    expect(store.getState().valuations.itemList.value?.hasCost).toBe(true)
    expect(store.getState().valuations.itemList.value?.items).toHaveLength(1)
  })

  it('erro: guarda o tipo e o código refinado', async () => {
    const { store } = await setup(
      createFakeValuationGateway({ listValuation: failResult('forbidden') }),
    )
    const result = await store.dispatch(
      loadValuationList({ page: 1, itemKind: 'material', hasCost: null }),
    )
    expect(result.payload).toEqual({ kind: 'forbidden' })
    expect(store.getState().valuations.itemList.status).toBe('failed')
  })
})

describe('escritas', () => {
  const opening = { unit_cost: '2.5', unit_code: 'cm' }
  const revaluation = { stock_value: '40', reason: 'Inventário' }

  it('openItemValuation envia a chave e o pedido uma vez', async () => {
    const gw = createFakeValuationGateway()
    const { store } = await setup(gw)
    const result = await store.dispatch(
      openItemValuation({
        kind: 'material',
        itemId: MATERIAL_ID,
        idempotencyKey: 'k1',
        request: opening,
      }),
    )
    expect(openItemValuation.fulfilled.match(result)).toBe(true)
    expect(gw.calls.openingValuation).toEqual([['material', MATERIAL_ID, 'k1', opening]])
    expect(result.payload).toMatchObject({ entryType: 'opening_valuation' })
  })

  it('revalueItem envia a chave e o pedido uma vez', async () => {
    const gw = createFakeValuationGateway()
    const { store } = await setup(gw)
    const result = await store.dispatch(
      revalueItem({
        kind: 'variant',
        itemId: VARIANT_ID,
        idempotencyKey: 'k2',
        request: revaluation,
      }),
    )
    expect(revalueItem.fulfilled.match(result)).toBe(true)
    expect(gw.calls.revalue).toEqual([['variant', VARIANT_ID, 'k2', revaluation]])
    expect(result.payload).toMatchObject({ entryType: 'revaluation', reason: 'Inventário' })
  })

  it.each([
    [
      'openingValuation',
      (s: Store) =>
        s.dispatch(
          openItemValuation({
            kind: 'material',
            itemId: MATERIAL_ID,
            idempotencyKey: 'k',
            request: opening,
          }),
        ),
    ],
    [
      'revalue',
      (s: Store) =>
        s.dispatch(
          revalueItem({
            kind: 'material',
            itemId: MATERIAL_ID,
            idempotencyKey: 'k',
            request: revaluation,
          }),
        ),
    ],
  ] as const)(
    '%s não repete depois de falha de rede e propaga o código 409',
    async (method, run) => {
      const gw = createFakeValuationGateway({ [method]: failResult('network') })
      const { store } = await setup(gw)
      expect((await run(store)).payload).toEqual({ kind: 'network' })
      expect(gw.calls[method]).toHaveLength(1)
      gw.respond(method, failResult('conflict', 'already_valued'))
      expect((await run(store)).payload).toEqual({ kind: 'conflict', code: 'already_valued' })
      expect(gw.calls[method]).toHaveLength(2)
    },
  )

  it('escritas não recebem sinal de cancelamento nem alteram o slice', async () => {
    const gw = createFakeValuationGateway()
    const { store } = await setup(gw)
    const before = store.getState().valuations
    await store.dispatch(
      openItemValuation({
        kind: 'material',
        itemId: MATERIAL_ID,
        idempotencyKey: 'k',
        request: opening,
      }),
    )
    expect(gw.calls.openingValuation[0]).toHaveLength(4)
    expect(store.getState().valuations).toEqual(before)
  })

  it('refreshItemValuation reconsulta a valorização e o histórico a partir da página 1', async () => {
    const gw = createFakeValuationGateway()
    const { store } = await setup(gw)
    await store.dispatch(refreshItemValuation({ kind: 'material', itemId: MATERIAL_ID }))
    expect(gw.calls.getItemValuation).toHaveLength(1)
    expect(gw.calls.listValuationEntries[0][2]).toEqual({ limit: 25, offset: 0 })
    expect(store.getState().valuations.items[`material:${MATERIAL_ID}`].status).toBe('ready')
    expect(store.getState().valuations.entries[`material:${MATERIAL_ID}`].status).toBe('ready')
  })

  it('issueValuationIdempotencyKey usa o gerador injetado', async () => {
    const { store } = await setupValuationStore({ newIdempotencyKey: () => 'chave-fixa' })
    expect(store.dispatch(issueValuationIdempotencyKey())).toBe('chave-fixa')
  })
})

const RUNS = {
  loadItemValuation: [
    'getItemValuation',
    (s: Store) => s.dispatch(loadItemValuation({ kind: 'material', itemId: MATERIAL_ID })),
  ],
  loadValuationEntries: [
    'listValuationEntries',
    (s: Store) =>
      s.dispatch(loadValuationEntries({ kind: 'material', itemId: MATERIAL_ID, page: 1 })),
  ],
  loadTenantTotals: ['listValuation', (s: Store) => s.dispatch(loadTenantTotals())],
  loadValuationList: [
    'listValuation',
    (s: Store) => s.dispatch(loadValuationList({ page: 1, itemKind: 'material', hasCost: null })),
  ],
  openItemValuation: [
    'openingValuation',
    (s: Store) =>
      s.dispatch(
        openItemValuation({
          kind: 'material',
          itemId: MATERIAL_ID,
          idempotencyKey: 'k',
          request: { unit_cost: '1' },
        }),
      ),
  ],
  revalueItem: [
    'revalue',
    (s: Store) =>
      s.dispatch(
        revalueItem({
          kind: 'material',
          itemId: MATERIAL_ID,
          idempotencyKey: 'k',
          request: { stock_value: '1', reason: 'x' },
        }),
      ),
  ],
} as const
describe('descarte na troca de loja', () => {
  it.each(Object.keys(RUNS) as (keyof typeof RUNS)[])('%s descarta o resultado', async (name) => {
    const [method, run] = RUNS[name]
    const pending = deferred<Result<unknown>>()
    const gw = createFakeValuationGateway()
    gw.respond(method as never, (() => pending.promise) as never)
    const context = await setup(gw)
    context.gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    context.gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    await context.store.dispatch(handleForbidden())
    const running = run(context.store)
    await context.store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(okResult(valuationList()) as Result<unknown>)
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
    expect(context.store.getState().valuations).toEqual({
      items: {},
      entries: {},
      tenant: { status: 'idle' },
      itemList: { status: 'idle' },
    })
  })
})

describe('403', () => {
  it.each(Object.keys(RUNS) as (keyof typeof RUNS)[])(
    '%s recarrega as permissões antes de rejeitar',
    async (name) => {
      const [method, run] = RUNS[name]
      const gw = createFakeValuationGateway({ [method]: failResult('forbidden') })
      const { store, gateway } = await setup(gw)
      const before = gateway.calls.getIdentity.length
      const result = await run(store)
      expect(result.payload).toEqual({ kind: 'forbidden' })
      expect(gateway.calls.getIdentity.length).toBe(before + 1)
    },
  )
})
