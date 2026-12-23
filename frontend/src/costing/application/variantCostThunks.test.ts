import { describe, expect, it } from 'vitest'
import {
  deferred,
  ok,
  twoTenantIdentity,
} from '../../identity/application/testing/fakeIdentityGateway'
import { handleForbidden, selectTenant } from '../../identity/application/thunks'
import type { Result } from './ports'
import { setupCostingStore } from './testing/costingStore'
import {
  NEW_STANDARD_COST_ID,
  PRODUCT_ID,
  productCostSummary,
  STANDARD_COST_ID,
  standardCost,
  standardCostSummaries,
  VARIANT_ID,
  variantCost,
} from './testing/costingFixtures'
import {
  createFakeVariantCostGateway,
  failResult,
  okResult,
  paginate,
} from './testing/fakeVariantCostGateway'
import {
  fixStandardCost,
  issueCostingIdempotencyKey,
  loadStandardCost,
  loadProductCostSummary,
  loadStandardCostHistory,
  loadVariantCost,
} from './variantCostThunks'

const setup = (variantCostGateway = createFakeVariantCostGateway()) =>
  setupCostingStore({ variantCostGateway })

describe('consultas', () => {
  it('loadVariantCost devolve o custo e envia o sinal do escopo', async () => {
    const gw = createFakeVariantCostGateway()
    const { store } = await setup(gw)
    const result = await store.dispatch(loadVariantCost({ variantId: VARIANT_ID }))
    expect(loadVariantCost.fulfilled.match(result)).toBe(true)
    expect(result.payload).toEqual(variantCost())
    expect(gw.calls.getVariantCost[0][0]).toBe(VARIANT_ID)
    expect(gw.calls.getVariantCost[0][1]).toBeInstanceOf(AbortSignal)
  })

  it('rejeita com o erro do gateway, sem marcar descarte', async () => {
    const { store } = await setup(
      createFakeVariantCostGateway({ getVariantCost: failResult('not_found') }),
    )
    const result = await store.dispatch(loadVariantCost({ variantId: VARIANT_ID }))
    expect(result.payload).toEqual({ kind: 'not_found' })
    expect(result.meta).toMatchObject({ requestStatus: 'rejected', discarded: false })
  })

  it('recarrega as permissões antes de rejeitar um 403', async () => {
    const { store, gateway } = await setup(
      createFakeVariantCostGateway({ getVariantCost: failResult('forbidden') }),
    )
    const before = gateway.calls.getIdentity.length
    const result = await store.dispatch(loadVariantCost({ variantId: VARIANT_ID }))
    expect(result.payload).toEqual({ kind: 'forbidden' })
    expect(gateway.calls.getIdentity.length).toBe(before + 1)
  })
})

describe('descarte na troca de loja', () => {
  it('loadVariantCost descarta o resultado que chega depois da troca', async () => {
    const pending = deferred<Result<unknown>>()
    const gw = createFakeVariantCostGateway()
    gw.respond('getVariantCost', (() => pending.promise) as never)
    const context = await setup(gw)
    context.gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    context.gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    await context.store.dispatch(handleForbidden())
    const running = context.store.dispatch(loadVariantCost({ variantId: VARIANT_ID }))
    await context.store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(okResult(variantCost()) as Result<unknown>)
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})

describe('padrão — consultas', () => {
  it('loadStandardCostHistory pede 25 por página com o deslocamento e o sinal', async () => {
    const all = standardCostSummaries(30)
    const gw = createFakeVariantCostGateway({ listStandardCosts: paginate(all) })
    const { store } = await setup(gw)
    const result = await store.dispatch(loadStandardCostHistory({ variantId: VARIANT_ID, page: 2 }))
    expect(result.payload).toEqual(all.slice(25))
    expect(gw.calls.listStandardCosts[0][0]).toBe(VARIANT_ID)
    expect(gw.calls.listStandardCosts[0][1]).toEqual({ limit: 25, offset: 25 })
    expect(gw.calls.listStandardCosts[0][2]).toBeInstanceOf(AbortSignal)
  })

  it('loadStandardCost devolve o custo padrão completo', async () => {
    const gw = createFakeVariantCostGateway()
    const { store } = await setup(gw)
    const result = await store.dispatch(loadStandardCost({ id: STANDARD_COST_ID }))
    expect(result.payload).toEqual(standardCost({ id: STANDARD_COST_ID }))
    expect(gw.calls.getStandardCost[0][0]).toBe(STANDARD_COST_ID)
  })
})

describe('padrão — fixação', () => {
  it('fixStandardCost envia a chave uma única vez, sem sinal', async () => {
    const gw = createFakeVariantCostGateway()
    const { store } = await setup(gw)
    const result = await store.dispatch(
      fixStandardCost({ variantId: VARIANT_ID, idempotencyKey: 'k1' }),
    )
    expect(fixStandardCost.fulfilled.match(result)).toBe(true)
    expect(result.payload).toMatchObject({ id: NEW_STANDARD_COST_ID })
    expect(gw.calls.fixStandardCost).toEqual([[VARIANT_ID, 'k1']])
  })

  it('não repete depois de falha de rede', async () => {
    const gw = createFakeVariantCostGateway({ fixStandardCost: failResult('network') })
    const { store } = await setup(gw)
    const result = await store.dispatch(
      fixStandardCost({ variantId: VARIANT_ID, idempotencyKey: 'k1' }),
    )
    expect(result.payload).toEqual({ kind: 'network' })
    expect(gw.calls.fixStandardCost).toHaveLength(1)
  })

  it('propaga o código refinado do 409', async () => {
    const { store } = await setup(
      createFakeVariantCostGateway({
        fixStandardCost: failResult('conflict', 'incomplete_estimate'),
      }),
    )
    const result = await store.dispatch(
      fixStandardCost({ variantId: VARIANT_ID, idempotencyKey: 'k1' }),
    )
    expect(result.payload).toEqual({ kind: 'conflict', code: 'incomplete_estimate' })
  })

  it('descarta o resultado que chega depois da troca de loja', async () => {
    const pending = deferred<Result<unknown>>()
    const gw = createFakeVariantCostGateway()
    gw.respond('fixStandardCost', (() => pending.promise) as never)
    const context = await setup(gw)
    context.gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    context.gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    await context.store.dispatch(handleForbidden())
    const running = context.store.dispatch(
      fixStandardCost({ variantId: VARIANT_ID, idempotencyKey: 'k1' }),
    )
    await context.store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(okResult(standardCost()) as Result<unknown>)
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })

  it('issueCostingIdempotencyKey usa o gerador injetado', async () => {
    const { store } = await setupCostingStore({ newIdempotencyKey: () => 'chave-fixa' })
    expect(store.dispatch(issueCostingIdempotencyKey())).toBe('chave-fixa')
  })
})

describe('resumo de custo do produto', () => {
  it('loadProductCostSummary devolve o resumo e envia o sinal do escopo', async () => {
    const gw = createFakeVariantCostGateway()
    const { store } = await setup(gw)
    const result = await store.dispatch(loadProductCostSummary({ productId: PRODUCT_ID }))
    expect(loadProductCostSummary.fulfilled.match(result)).toBe(true)
    expect(result.payload).toEqual(productCostSummary())
    expect(gw.calls.getProductCostSummary[0][0]).toBe(PRODUCT_ID)
    expect(gw.calls.getProductCostSummary[0][1]).toBeInstanceOf(AbortSignal)
  })

  it('rejeita com o erro do gateway', async () => {
    const { store } = await setup(
      createFakeVariantCostGateway({ getProductCostSummary: failResult('unavailable') }),
    )
    const result = await store.dispatch(loadProductCostSummary({ productId: PRODUCT_ID }))
    expect(result.payload).toEqual({ kind: 'unavailable' })
  })

  it('descarta o resultado que chega depois da troca de loja', async () => {
    const pending = deferred<Result<unknown>>()
    const gw = createFakeVariantCostGateway()
    gw.respond('getProductCostSummary', (() => pending.promise) as never)
    const context = await setup(gw)
    context.gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    context.gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    await context.store.dispatch(handleForbidden())
    const running = context.store.dispatch(loadProductCostSummary({ productId: PRODUCT_ID }))
    await context.store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(okResult(productCostSummary()) as Result<unknown>)
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})
