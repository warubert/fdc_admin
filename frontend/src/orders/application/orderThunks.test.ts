import { describe, expect, it } from 'vitest'
import {
  buildIdentity,
  createFakeIdentityGateway,
  deferred,
  membership,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import { login, selectTenant } from '../../identity/application/thunks'
import { makeStore } from '../../store/store'
import { EMPTY_FILTERS } from '../domain/orderFilters'
import {
  appendShipmentEvent,
  cancelOrder,
  confirmOrder,
  issueOrderIdempotencyKey,
  loadOrder,
  loadOrders,
  shipOrder,
} from './orderThunks'
import type { Result } from './ports'
import type { OrderDetail, Shipment } from '../domain/order'
import {
  createFakeOrdersGateway,
  orderDetail,
  ordersFail,
  ordersOk,
  orderSummary,
  shipment,
} from './testing/fakeOrdersGateway'

const PERMISSIONS = ['sales.orders.read', 'sales.orders.manage']

async function setup(ordersGateway = createFakeOrdersGateway()) {
  const identity = (activeTenantId: string) =>
    buildIdentity({
      activeTenantId,
      memberships: [
        membership({ permissions: PERMISSIONS }),
        membership({ tenantId: 'tenant-b', name: 'Loja Beta', permissions: PERMISSIONS }),
      ],
    })
  const gateway = createFakeIdentityGateway({ getIdentity: ok(identity('tenant-a')) })
  gateway.respond('selectTenant', (tenantId) => {
    gateway.respond('getIdentity', ok(identity(tenantId)))
    return ok(identity(tenantId))
  })
  const store = makeStore({ gateway, ordersGateway })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha-de-teste' }))
  await new Promise((resolve) => setTimeout(resolve))
  return { store, gateway, ordersGateway }
}

const switchTenant = (store: ReturnType<typeof makeStore>) =>
  store.dispatch(selectTenant({ tenantId: 'tenant-b' }))

describe('thunks de leitura dos pedidos', () => {
  it('lista com a consulta dos filtros e guarda se há próxima página', async () => {
    const items = Array.from({ length: 25 }, (_, index) => orderSummary({ id: `o${index}` }))
    const { store, ordersGateway } = await setup(
      createFakeOrdersGateway({ listOrders: ordersOk({ items }) }),
    )
    await store.dispatch(
      loadOrders({ filters: { ...EMPTY_FILTERS, status: 'confirmed' }, page: 2 }),
    )
    expect(ordersGateway.calls.listOrders).toEqual([{ status: 'confirmed', limit: 25, offset: 25 }])
    expect(store.getState().orders.list).toMatchObject({
      status: 'ready',
      page: 2,
      key: 'estado=confirmed&pagina=2',
      hasNext: true,
    })
  })

  it('carrega o detalhe', async () => {
    const { store, ordersGateway } = await setup()
    const orderId = orderDetail().id
    await store.dispatch(loadOrder({ orderId }))
    expect(ordersGateway.calls.getOrder).toEqual([orderId])
    expect(store.getState().orders.detail.data).toEqual(orderDetail())
  })

  it('descarta a resposta que chega depois da troca de loja', async () => {
    const pending = deferred<Result<OrderDetail>>()
    const { store } = await setup(createFakeOrdersGateway({ getOrder: () => pending.promise }))
    const request = store.dispatch(loadOrder({ orderId: orderDetail().id }))
    await switchTenant(store)
    pending.resolve(ordersOk(orderDetail()))
    const result = await request
    expect(result.meta).toMatchObject({ discarded: true })
    expect(store.getState().orders.detail.data).toBeNull()
  })

  it('403 recarrega as permissões', async () => {
    const { store, gateway } = await setup(
      createFakeOrdersGateway({ listOrders: ordersFail('forbidden') }),
    )
    const before = gateway.calls.getIdentity.length
    await store.dispatch(loadOrders({ filters: EMPTY_FILTERS, page: 1 }))
    expect(gateway.calls.getIdentity.length).toBeGreaterThan(before)
    expect(store.getState().orders.list.error).toEqual({ kind: 'forbidden' })
  })
})

const ID = orderDetail().id
const lineOf = (store: ReturnType<typeof makeStore>) => store.getState().orders.list.items[0]

async function opened(ordersGateway = createFakeOrdersGateway()) {
  const context = await setup(ordersGateway)
  await context.store.dispatch(loadOrders({ filters: EMPTY_FILTERS, page: 1 }))
  await context.store.dispatch(loadOrder({ orderId: ID }))
  return context
}

describe('confirmar e cancelar', () => {
  it('sucesso substitui o detalhe aberto e atualiza a linha da lista', async () => {
    const confirmed = orderDetail({ status: 'confirmed', expiresAt: null })
    const { store } = await opened(createFakeOrdersGateway({ confirmOrder: ordersOk(confirmed) }))
    await store.dispatch(confirmOrder({ orderId: ID }))
    expect(store.getState().orders.detail.data).toEqual(confirmed)
    expect(lineOf(store)).toMatchObject({ status: 'confirmed', expiresAt: null })
    expect(store.getState().orders.action).toMatchObject({ status: 'idle', error: null })
  })

  it('cancelar envia o motivo', async () => {
    const { store, ordersGateway } = await opened()
    await store.dispatch(
      cancelOrder({ orderId: ID, request: { reason: 'out_of_stock', note: null } }),
    )
    expect(ordersGateway.calls.cancelOrder).toEqual([
      { orderId: ID, request: { reason: 'out_of_stock', note: null } },
    ])
    expect(store.getState().orders.detail.data?.status).toBe('cancelled')
  })

  it.each([
    ['409 de transição', ordersFail('conflict', { reason: 'order_transition_not_allowed' })],
    ['rede', ordersFail('network')],
  ])('%s relê o detalhe sem repetir a ação', async (_name, reply) => {
    const { store, ordersGateway } = await opened(createFakeOrdersGateway({ confirmOrder: reply }))
    ordersGateway.respond('getOrder', ordersOk(orderDetail({ status: 'cancelled' })))
    await store.dispatch(confirmOrder({ orderId: ID }))
    expect(ordersGateway.calls.confirmOrder).toHaveLength(1)
    expect(ordersGateway.calls.getOrder).toHaveLength(2)
    expect(store.getState().orders.detail.data?.status).toBe('cancelled')
    expect(store.getState().orders.action).toMatchObject({ kind: 'confirm', status: 'failed' })
  })

  it('429 guarda até quando esperar', async () => {
    const { store } = await opened(
      createFakeOrdersGateway({
        confirmOrder: ordersFail('unavailable', { retryAfterSeconds: 30 }),
      }),
    )
    const before = Date.now()
    await store.dispatch(confirmOrder({ orderId: ID }))
    const { error } = store.getState().orders.action
    expect(error?.retryUntil).toBeGreaterThanOrEqual(before + 30_000)
  })

  it('descarta o resultado depois da troca de loja', async () => {
    const pending = deferred<Result<OrderDetail>>()
    const { store } = await opened(createFakeOrdersGateway({ confirmOrder: () => pending.promise }))
    const request = store.dispatch(confirmOrder({ orderId: ID }))
    await switchTenant(store)
    pending.resolve(ordersOk(orderDetail({ status: 'confirmed' })))
    expect((await request).meta).toMatchObject({ discarded: true })
    expect(store.getState().orders.detail.data).toBeNull()
    expect(store.getState().orders.action.status).toBe('idle')
  })
})

const shipRequest = { carrier: null, tracking_code: null, shipped_at: null }
const eventRequest = { kind: 'delivered', occurred_at: 1, description: null } as const
const confirmedOrder = orderDetail({ status: 'confirmed' })
const shippedOrder = orderDetail({
  status: 'confirmed',
  fulfillmentStatus: 'shipped',
  shipment: shipment(),
})

describe('expedir e acrescentar evento', () => {
  it('envia a chave recebida, aplica a expedição e relê o pedido', async () => {
    const { store, ordersGateway } = await opened(
      createFakeOrdersGateway({ getOrder: ordersOk(confirmedOrder) }),
    )
    ordersGateway.respond('getOrder', ordersOk(shippedOrder))
    await store.dispatch(shipOrder({ orderId: ID, request: shipRequest, idempotencyKey: 'chave' }))
    expect(ordersGateway.calls.shipOrder).toEqual([
      { orderId: ID, request: shipRequest, key: 'chave' },
    ])
    expect(ordersGateway.calls.getOrder).toHaveLength(2)
    expect(store.getState().orders.detail.data).toEqual(shippedOrder)
    expect(lineOf(store).fulfillmentStatus).toBe('shipped')
  })

  it('evento aplica a expedição mesmo se a releitura falhar', async () => {
    const delivered = shipment({ status: 'delivered' })
    const { store, ordersGateway } = await opened(
      createFakeOrdersGateway({
        getOrder: ordersOk(shippedOrder),
        appendShipmentEvent: ordersOk(delivered),
      }),
    )
    ordersGateway.respond('getOrder', ordersFail('network'))
    await store.dispatch(
      appendShipmentEvent({ orderId: ID, request: eventRequest, idempotencyKey: 'k' }),
    )
    expect(store.getState().orders.detail).toMatchObject({
      status: 'failed',
      data: { shipment: delivered },
    })
  })

  it.each([
    ['insufficient_stock', 1],
    ['idempotency_key_conflict', 1],
    ['shipment_closed', 2],
    ['order_transition_not_allowed', 2],
  ] as const)('409 %s: %i leitura(s), sem repetir', async (reason, reads) => {
    const { store, ordersGateway } = await opened(
      createFakeOrdersGateway({ shipOrder: ordersFail('conflict', { reason }) }),
    )
    await store.dispatch(shipOrder({ orderId: ID, request: shipRequest, idempotencyKey: 'k' }))
    expect(ordersGateway.calls.getOrder).toHaveLength(reads)
    expect(ordersGateway.calls.shipOrder).toHaveLength(1)
  })

  it('rede não repete nem relê', async () => {
    const { store, ordersGateway } = await opened(
      createFakeOrdersGateway({ appendShipmentEvent: ordersFail('network') }),
    )
    await store.dispatch(
      appendShipmentEvent({ orderId: ID, request: eventRequest, idempotencyKey: 'k' }),
    )
    expect(ordersGateway.calls.appendShipmentEvent).toHaveLength(1)
    expect(ordersGateway.calls.getOrder).toHaveLength(1)
  })

  it('descarta o resultado depois da troca de loja', async () => {
    const pending = deferred<Result<Shipment>>()
    const { store, ordersGateway } = await opened(
      createFakeOrdersGateway({ shipOrder: () => pending.promise }),
    )
    const request = store.dispatch(
      shipOrder({ orderId: ID, request: shipRequest, idempotencyKey: 'k' }),
    )
    await switchTenant(store)
    pending.resolve(ordersOk(shipment()))
    expect((await request).meta).toMatchObject({ discarded: true })
    expect(ordersGateway.calls.getOrder).toHaveLength(1)
  })

  it('emite chaves de idempotência', async () => {
    const { store } = await setup()
    const first = store.dispatch(issueOrderIdempotencyKey())
    expect(first).not.toBe('')
    expect(store.dispatch(issueOrderIdempotencyKey())).not.toBe(first)
  })
})
