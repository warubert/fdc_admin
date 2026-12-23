import { describe, expect, it } from 'vitest'
import { setupCostingStore } from '../application/testing/costingStore'
import {
  PRODUCT_ID,
  productCostSummary,
  STANDARD_COST_ID,
  standardCostSummaries,
  VARIANT_ID,
  variantCost,
} from '../application/testing/costingFixtures'
import {
  createFakeVariantCostGateway,
  failResult,
  okResult,
  paginate,
} from '../application/testing/fakeVariantCostGateway'
import {
  loadProductCostSummary,
  loadStandardCost,
  loadStandardCostHistory,
  loadVariantCost,
} from '../application/variantCostThunks'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  selectCanManageCosting,
  selectCanReadCosting,
  selectCanSeeVariantCost,
  selectProductSummaryEntry,
  selectStandardCostEntry,
  selectStandardHistoryEntry,
  selectVariantCostEntry,
} from './costingSelectors'

describe('permissões', () => {
  it('leitura, gestão e visibilidade do custo pelas permissões da loja ativa', async () => {
    const all = await setupCostingStore()
    expect(selectCanReadCosting(all.store.getState())).toBe(true)
    expect(selectCanManageCosting(all.store.getState())).toBe(true)
    expect(selectCanSeeVariantCost(all.store.getState())).toBe(true)
    const reader = await setupCostingStore({
      permissions: ['catalog.products.read', 'costing.read'],
    })
    expect(selectCanManageCosting(reader.store.getState())).toBe(false)
    expect(selectCanSeeVariantCost(reader.store.getState())).toBe(true)
    const none = await setupCostingStore({ permissions: ['catalog.products.read'] })
    expect(selectCanReadCosting(none.store.getState())).toBe(false)
    expect(selectCanSeeVariantCost(none.store.getState())).toBe(false)
    const costOnly = await setupCostingStore({ permissions: ['costing.read'] })
    expect(selectCanSeeVariantCost(costOnly.store.getState())).toBe(false)
  })
})

describe('custo por variante', () => {
  it('é "idle" até a consulta e depois guarda o custo por variante', async () => {
    const { store } = await setupCostingStore({
      variantCostGateway: createFakeVariantCostGateway({
        getVariantCost: (variantId) => okResult(variantCost({ variantId })),
      }),
    })
    expect(selectVariantCostEntry(store.getState(), VARIANT_ID).status).toBe('idle')
    await store.dispatch(loadVariantCost({ variantId: VARIANT_ID }))
    await store.dispatch(loadVariantCost({ variantId: 'outra' }))
    const entry = selectVariantCostEntry(store.getState(), VARIANT_ID)
    expect(entry.status).toBe('ready')
    expect(entry.value).toEqual(variantCost({ variantId: VARIANT_ID }))
    expect(selectVariantCostEntry(store.getState(), 'outra').value?.variantId).toBe('outra')
    expect(store.getState().variantCosts.costs[VARIANT_ID].value?.productId).toBe(PRODUCT_ID)
  })

  it('guarda o erro da falha e o descarta na recarga bem-sucedida', async () => {
    const gw = createFakeVariantCostGateway({ getVariantCost: failResult('unavailable') })
    const { store } = await setupCostingStore({ variantCostGateway: gw })
    await store.dispatch(loadVariantCost({ variantId: VARIANT_ID }))
    expect(selectVariantCostEntry(store.getState(), VARIANT_ID)).toMatchObject({
      status: 'failed',
      error: { kind: 'unavailable' },
    })
    gw.respond('getVariantCost', okResult(variantCost()))
    await store.dispatch(loadVariantCost({ variantId: VARIANT_ID }))
    const entry = selectVariantCostEntry(store.getState(), VARIANT_ID)
    expect(entry.status).toBe('ready')
    expect(entry.error).toBeUndefined()
  })

  it('ignora a resposta de uma requisição obsoleta', async () => {
    const first = Promise.withResolvers<ReturnType<typeof okResult>>()
    const gw = createFakeVariantCostGateway()
    gw.respond('getVariantCost', (() => first.promise) as never)
    const { store } = await setupCostingStore({ variantCostGateway: gw })
    const slow = store.dispatch(loadVariantCost({ variantId: VARIANT_ID }))
    gw.respond('getVariantCost', okResult(variantCost({ price: null })))
    await store.dispatch(loadVariantCost({ variantId: VARIANT_ID }))
    first.resolve(okResult(variantCost({ price: { amount: '1.00', currency: 'BRL' } })))
    await slow
    expect(selectVariantCostEntry(store.getState(), VARIANT_ID).value?.price).toBeNull()
  })

  it('volta ao inicial na troca de loja e no fim da sessão', async () => {
    const { store } = await setupCostingStore()
    await store.dispatch(loadVariantCost({ variantId: VARIANT_ID }))
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    expect(selectVariantCostEntry(store.getState(), VARIANT_ID).status).toBe('idle')
    await store.dispatch(loadVariantCost({ variantId: VARIANT_ID }))
    store.dispatch(sessionEnded({ reason: 'logout' }))
    expect(selectVariantCostEntry(store.getState(), VARIANT_ID).status).toBe('idle')
  })
})

describe('histórico de padrões', () => {
  it('guarda a página carregada e se há próxima', async () => {
    const all = standardCostSummaries(30)
    const { store } = await setupCostingStore({
      variantCostGateway: createFakeVariantCostGateway({ listStandardCosts: paginate(all) }),
    })
    expect(selectStandardHistoryEntry(store.getState(), VARIANT_ID).status).toBe('idle')
    await store.dispatch(loadStandardCostHistory({ variantId: VARIANT_ID, page: 1 }))
    const first = selectStandardHistoryEntry(store.getState(), VARIANT_ID)
    expect(first.value).toMatchObject({ page: 1, hasNext: true })
    expect(first.value?.items).toHaveLength(25)
    await store.dispatch(loadStandardCostHistory({ variantId: VARIANT_ID, page: 2 }))
    const second = selectStandardHistoryEntry(store.getState(), VARIANT_ID)
    expect(second.value).toMatchObject({ page: 2, hasNext: false })
    expect(second.value?.items).toHaveLength(5)
  })

  it('a falha mantém a página anterior e guarda o erro', async () => {
    const gw = createFakeVariantCostGateway({
      listStandardCosts: paginate(standardCostSummaries(3)),
    })
    const { store } = await setupCostingStore({ variantCostGateway: gw })
    await store.dispatch(loadStandardCostHistory({ variantId: VARIANT_ID, page: 1 }))
    gw.respond('listStandardCosts', failResult('network'))
    await store.dispatch(loadStandardCostHistory({ variantId: VARIANT_ID, page: 2 }))
    const entry = selectStandardHistoryEntry(store.getState(), VARIANT_ID)
    expect(entry.status).toBe('failed')
    expect(entry.error).toEqual({ kind: 'network' })
  })
})

describe('custo padrão completo', () => {
  it('guarda por identificador e volta ao inicial na troca de loja', async () => {
    const { store } = await setupCostingStore()
    expect(selectStandardCostEntry(store.getState(), STANDARD_COST_ID).status).toBe('idle')
    await store.dispatch(loadStandardCost({ id: STANDARD_COST_ID }))
    expect(selectStandardCostEntry(store.getState(), STANDARD_COST_ID).value?.id).toBe(
      STANDARD_COST_ID,
    )
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    expect(selectStandardCostEntry(store.getState(), STANDARD_COST_ID).status).toBe('idle')
  })
})

describe('resumo do produto', () => {
  it('guarda por produto, mantém a falha e volta ao inicial na troca de loja', async () => {
    const gw = createFakeVariantCostGateway({
      getProductCostSummary: (productId) => okResult(productCostSummary({ productId })),
    })
    const { store } = await setupCostingStore({ variantCostGateway: gw })
    expect(selectProductSummaryEntry(store.getState(), PRODUCT_ID).status).toBe('idle')
    await store.dispatch(loadProductCostSummary({ productId: PRODUCT_ID }))
    expect(selectProductSummaryEntry(store.getState(), PRODUCT_ID).value).toEqual(
      productCostSummary(),
    )
    gw.respond('getProductCostSummary', failResult('network'))
    await store.dispatch(loadProductCostSummary({ productId: PRODUCT_ID }))
    expect(selectProductSummaryEntry(store.getState(), PRODUCT_ID)).toMatchObject({
      status: 'failed',
      error: { kind: 'network' },
    })
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    expect(selectProductSummaryEntry(store.getState(), PRODUCT_ID).status).toBe('idle')
  })
})
