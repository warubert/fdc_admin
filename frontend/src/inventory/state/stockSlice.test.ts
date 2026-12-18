import type { UnknownAction } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'
import { loadVariantPage } from '../../catalog/application/variantThunks'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { stockMovement } from '../application/testing/fakeStockGateway'
import {
  loadStockMovements,
  loadVariantStock,
  recordStockMovement,
} from '../application/stockThunks'
import { initialStockState, stockSlice, type StockState } from './stockSlice'

const reducer = stockSlice.reducer
const reduce = (actions: UnknownAction[], state: StockState = initialStockState) =>
  actions.reduce(reducer, state)

const balancePending = (requestId: string, variantId = 'v1') =>
  loadVariantStock.pending(requestId, { variantId })
const balanceFulfilled = (requestId: string, quantity = 12, variantId = 'v1') =>
  loadVariantStock.fulfilled({ variantId, quantity }, requestId, { variantId })
const balanceRejected = (requestId: string, discarded = false, variantId = 'v1') =>
  loadVariantStock.rejected(null, requestId, { variantId }, { kind: 'network' }, { discarded })

const listPending = (requestId: string, page = 1, variantId = 'v1') =>
  loadStockMovements.pending(requestId, { variantId, page })
const listFulfilled = (requestId: string, items = [stockMovement()], page = 1, variantId = 'v1') =>
  loadStockMovements.fulfilled(items, requestId, { variantId, page })
const listRejected = (requestId: string, discarded = false, page = 1, variantId = 'v1') =>
  loadStockMovements.rejected(
    null,
    requestId,
    { variantId, page },
    { kind: 'unavailable' },
    {
      discarded,
    },
  )

describe('saldos', () => {
  it('começa vazio', () => {
    const state = reducer(undefined, { type: '@@init' })
    expect(state.balances).toEqual({})
    expect(state.movements).toMatchObject({ status: 'idle', items: [], variantId: null })
  })

  it('pending marca carregando; fulfilled grava a quantidade', () => {
    expect(reduce([balancePending('r1')]).balances.v1).toEqual({
      status: 'loading',
      requestId: 'r1',
    })
    expect(reduce([balancePending('r1'), balanceFulfilled('r1', 7)]).balances.v1).toEqual({
      status: 'ready',
      quantity: 7,
      requestId: 'r1',
    })
  })

  it('rejected grava failed com o erro', () => {
    expect(reduce([balancePending('r1'), balanceRejected('r1')]).balances.v1).toEqual({
      status: 'failed',
      error: { kind: 'network' },
      requestId: 'r1',
    })
  })

  it('ignora requestId obsoleto, rejeição descartada e variante não pedida', () => {
    const stale = reduce([
      balancePending('r1'),
      balancePending('r2'),
      balanceFulfilled('r1'),
      balanceRejected('r1'),
    ])
    expect(stale.balances.v1).toEqual({ status: 'loading', requestId: 'r2' })
    expect(reduce([balancePending('r1'), balanceRejected('r1', true)]).balances.v1.status).toBe(
      'loading',
    )
    expect(reduce([balanceFulfilled('r1')]).balances).toEqual({})
  })

  it('recordStockMovement.fulfilled grava o saldo após o movimento', () => {
    const state = reduce([
      recordStockMovement.fulfilled(stockMovement({ balanceAfter: 33 }), 'r9', {
        variantId: 'v1',
        request: { type: 'inbound', quantity: 1, reason: 'other', note: 'x', unitCost: null },
        idempotencyKey: 'k',
      }),
    ])
    expect(state.balances.v1).toEqual({ status: 'ready', quantity: 33, requestId: 'r9' })
  })

  it('consulta anterior ao registro não sobrescreve o saldo confirmado', () => {
    const state = reduce([
      balancePending('r1'),
      recordStockMovement.fulfilled(stockMovement({ balanceAfter: 33 }), 'r9', {
        variantId: 'v1',
        request: { type: 'inbound', quantity: 1, reason: 'other', note: 'x', unitCost: null },
        idempotencyKey: 'k',
      }),
      balanceFulfilled('r1', 1),
    ])
    expect(state.balances.v1).toMatchObject({ status: 'ready', quantity: 33 })
  })

  it('loadVariantPage.pending limpa só os saldos', () => {
    const state = reduce([
      balancePending('r1'),
      balanceFulfilled('r1'),
      listPending('l1'),
      listFulfilled('l1'),
      loadVariantPage.pending('p', { productId: 'p1', page: 2 }),
    ])
    expect(state.balances).toEqual({})
    expect(state.movements.status).toBe('ready')
  })

  it.each([
    ['tenantContextReset', tenantContextReset({ reason: 'switch' })],
    ['sessionEnded', sessionEnded({ reason: 'revoked' })],
  ])('%s limpa tudo', (_, action) => {
    const state = reduce([
      balancePending('r1'),
      balanceFulfilled('r1'),
      listPending('l1'),
      listFulfilled('l1'),
      action as UnknownAction,
    ])
    expect(state).toEqual(initialStockState)
  })
})

describe('histórico', () => {
  it('pending zera os itens e registra variante e página', () => {
    const state = reduce([listPending('l1'), listFulfilled('l1'), listPending('l2', 2)])
    expect(state.movements).toEqual({
      variantId: 'v1',
      page: 2,
      status: 'loading',
      items: [],
      hasNext: false,
      error: null,
      requestId: 'l2',
    })
  })

  it('fulfilled com página cheia (25) indica próxima', () => {
    const full = Array.from({ length: 25 }, (_, index) => stockMovement({ id: `m${index}` }))
    const state = reduce([listPending('l1'), listFulfilled('l1', full)])
    expect(state.movements).toMatchObject({ status: 'ready', hasNext: true })
    expect(state.movements.items).toHaveLength(25)
  })

  it('fulfilled com página incompleta não indica próxima', () => {
    const state = reduce([listPending('l1'), listFulfilled('l1')])
    expect(state.movements).toMatchObject({ status: 'ready', hasNext: false })
  })

  it('rejected grava failed; descartada e obsoleta são ignoradas', () => {
    expect(reduce([listPending('l1'), listRejected('l1')]).movements).toMatchObject({
      status: 'failed',
      error: { kind: 'unavailable' },
    })
    expect(reduce([listPending('l1'), listRejected('l1', true)]).movements.status).toBe('loading')
    const stale = reduce([listPending('l1'), listPending('l2'), listFulfilled('l1')])
    expect(stale.movements).toMatchObject({ status: 'loading', requestId: 'l2' })
    expect(
      reduce([listPending('l1'), listPending('l2'), listRejected('l1')]).movements.status,
    ).toBe('loading')
  })
})
