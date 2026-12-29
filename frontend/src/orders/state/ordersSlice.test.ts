import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadOrder, loadOrders } from '../application/orderThunks'
import { orderDetail, orderSummary } from '../application/testing/fakeOrdersGateway'
import { EMPTY_FILTERS } from '../domain/orderFilters'
import { initialOrdersState, ordersSlice, type OrdersState } from './ordersSlice'

const reducer = ordersSlice.reducer
const listArg = { filters: EMPTY_FILTERS, page: 1 }
const ID = orderDetail().id

const listPending = (state: OrdersState, requestId: string, page = 1) =>
  reducer(state, loadOrders.pending(requestId, { ...listArg, page }))
const detailPending = (state: OrdersState, requestId: string, orderId = ID) =>
  reducer(state, loadOrder.pending(requestId, { orderId }))
const page = { items: [orderSummary()], hasNext: false }

describe('ordersSlice: lista e detalhe', () => {
  it('estado inicial', () => {
    expect(initialOrdersState).toMatchObject({
      list: {
        status: 'idle',
        key: null,
        page: 1,
        items: [],
        hasNext: false,
        error: null,
        requestId: null,
        firstPageRequired: false,
      },
      detail: { orderId: null, status: 'idle', data: null, error: null, requestId: null },
      action: { kind: null, status: 'idle', error: null },
    })
  })

  it('lista: carrega, guarda e ignora resposta antiga ou descartada', () => {
    let state = listPending(initialOrdersState, 'r1')
    expect(state.list.status).toBe('loading')
    state = listPending(state, 'r2')
    expect(reducer(state, loadOrders.fulfilled(page, 'r1', listArg))).toEqual(state)
    expect(
      reducer(
        state,
        loadOrders.rejected(null, 'r2', listArg, { kind: 'unexpected' }, { discarded: true }),
      ),
    ).toEqual(state)
    const ready = reducer(state, loadOrders.fulfilled(page, 'r2', listArg))
    expect(ready.list).toMatchObject({ status: 'ready', items: page.items, hasNext: false })
    const failed = reducer(
      state,
      loadOrders.rejected(null, 'r2', listArg, { kind: 'network' }, { discarded: false }),
    )
    expect(failed.list).toMatchObject({ status: 'failed', error: { kind: 'network' } })
  })

  it('lista: outra consulta não mostra os itens anteriores', () => {
    let state = listPending(initialOrdersState, 'r1')
    state = reducer(state, loadOrders.fulfilled(page, 'r1', listArg))
    expect(listPending(state, 'r2', 2).list.items).toEqual([])
    expect(listPending(state, 'r3', 1).list.items).toEqual(page.items)
  })

  it('detalhe: carrega, ignora antiga e descartada, e não reaproveita outro pedido', () => {
    let state = detailPending(initialOrdersState, 'r1')
    state = detailPending(state, 'r2')
    const arg = { orderId: ID }
    expect(reducer(state, loadOrder.fulfilled(orderDetail(), 'r1', arg))).toEqual(state)
    expect(
      reducer(
        state,
        loadOrder.rejected(null, 'r2', arg, { kind: 'unexpected' }, { discarded: true }),
      ),
    ).toEqual(state)
    const ready = reducer(state, loadOrder.fulfilled(orderDetail(), 'r2', arg))
    expect(ready.detail).toMatchObject({ status: 'ready', orderId: ID })
    expect(detailPending(ready, 'r3', 'outro').detail.data).toBeNull()
    const failed = reducer(
      state,
      loadOrder.rejected(null, 'r2', arg, { kind: 'not_found' }, { discarded: false }),
    )
    expect(failed.detail).toMatchObject({ status: 'failed', error: { kind: 'not_found' } })
  })

  it('troca de loja zera e exige a primeira página se a lista estava aberta', () => {
    const opened = listPending(initialOrdersState, 'r1', 3)
    const reset = reducer(opened, tenantContextReset({ reason: 'switch' }))
    expect(reset).toEqual({
      ...initialOrdersState,
      list: { ...initialOrdersState.list, firstPageRequired: true },
    })
    expect(reducer(reset, tenantContextReset({ reason: 'switch' })).list.firstPageRequired).toBe(
      true,
    )
    expect(reducer(initialOrdersState, tenantContextReset({ reason: 'switch' }))).toEqual(
      initialOrdersState,
    )
  })

  it('fim da sessão zera tudo', () => {
    const opened = detailPending(listPending(initialOrdersState, 'r1'), 'r2')
    expect(reducer(opened, sessionEnded({ reason: 'logout' }))).toEqual(initialOrdersState)
  })
})
