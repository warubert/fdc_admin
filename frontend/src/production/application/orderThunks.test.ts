import { describe, expect, it } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import {
  availability,
  inProgressOrder,
  order,
  ORDER_ID,
  OPERATION_ID,
  orderSummaries,
  plannedOrder,
  VARIANT_ID,
} from './testing/productionFixtures'
import {
  createFakeProductionGateway,
  failResult,
  okResult,
  paginate,
} from './testing/fakeProductionGateway'
import { setupProductionStore } from './testing/productionStore'
import {
  cancelOrder,
  createOrder,
  issueProductionIdempotencyKey,
  loadAvailability,
  loadOrder,
  loadOrders,
  NO_FILTERS,
  operationTransition,
  pauseOrder,
  planOrder,
  refreshSpecification,
  releaseOrder,
  resumeOrder,
  startOrder,
  updateOrder,
} from './orderThunks'

const setup = (productionGateway = createFakeProductionGateway(), permissions?: string[]) =>
  setupProductionStore({ productionGateway, permissions })

describe('listas', () => {
  it('lista geral: filtros, offset e hasNext só com página cheia (25)', async () => {
    const gateway = createFakeProductionGateway({ listOrders: okResult(orderSummaries(25)) })
    const { store } = await setup(gateway)
    await store.dispatch(
      loadOrders({
        variantId: null,
        page: 2,
        filters: { status: 'planned', dueFrom: '2026-12-01', dueTo: null },
      }),
    )
    expect(gateway.calls.listOrders[0][0]).toEqual({
      status: 'planned',
      variantId: null,
      dueFrom: '2026-12-01',
      dueTo: null,
      limit: 25,
      offset: 25,
    })
    expect(gateway.calls.listOrders[0][1]).toBeInstanceOf(AbortSignal)
    expect(store.getState().productionOrders.general).toMatchObject({
      status: 'ready',
      value: { page: 2, hasNext: true, filters: { status: 'planned' } },
    })
    gateway.respond('listOrders', okResult(orderSummaries(3)))
    await store.dispatch(loadOrders({ variantId: null, page: 1, filters: NO_FILTERS }))
    expect(store.getState().productionOrders.general.value?.hasNext).toBe(false)
  })

  it('lista da variante usa variant_id e guarda por variante', async () => {
    const gateway = createFakeProductionGateway({
      listOrders: paginate(orderSummaries(30)),
    })
    const { store } = await setup(gateway)
    await store.dispatch(loadOrders({ variantId: VARIANT_ID, page: 1, filters: NO_FILTERS }))
    expect(gateway.calls.listOrders[0][0]).toMatchObject({ variantId: VARIANT_ID, limit: 25 })
    expect(store.getState().productionOrders.byVariant[VARIANT_ID]?.value).toMatchObject({
      hasNext: true,
    })
    expect(store.getState().productionOrders.general.status).toBe('idle')
  })

  it('loadOrder e loadAvailability usam o sinal do escopo', async () => {
    const gateway = createFakeProductionGateway({ getOrder: okResult(plannedOrder()) })
    const { store } = await setup(gateway)
    const result = await store.dispatch(loadOrder({ id: ORDER_ID }))
    expect(result.payload).toEqual(plannedOrder())
    expect(gateway.calls.getOrder[0][1]).toBeInstanceOf(AbortSignal)
    await store.dispatch(loadAvailability({ id: ORDER_ID }))
    expect(store.getState().productionOrders.availability[ORDER_ID]?.value).toEqual(availability())
  })
})

describe('criação', () => {
  it('devolve a ordem, usa a chave da intenção e nunca repete', async () => {
    const gateway = createFakeProductionGateway({ createOrder: okResult(order({ number: 8 })) })
    const { store } = await setup(gateway)
    const result = await store.dispatch(
      createOrder({
        key: 'chave-7',
        request: { variantId: VARIANT_ID, quantity: 10, dueDate: null, note: null },
      }),
    )
    expect(result.payload).toMatchObject({ number: 8 })
    expect(gateway.calls.createOrder).toEqual([
      ['chave-7', { variantId: VARIANT_ID, quantity: 10, dueDate: null, note: null }],
    ])
  })

  it('falha não é repetida e devolve o erro', async () => {
    const gateway = createFakeProductionGateway({ createOrder: failResult('network') })
    const { store } = await setup(gateway)
    const result = await store.dispatch(
      createOrder({
        key: 'k',
        request: { variantId: VARIANT_ID, quantity: 1, dueDate: null, note: null },
      }),
    )
    expect(result.payload).toEqual({ kind: 'network' })
    expect(gateway.calls.createOrder).toHaveLength(1)
  })

  it('emite chaves novas do gerador injetado', async () => {
    const { store } = await setup()
    expect(store.dispatch(issueProductionIdempotencyKey())).toBe('chave-1')
    expect(store.dispatch(issueProductionIdempotencyKey())).toBe('chave-2')
  })
})

describe('transições de ordem', () => {
  it('writing por ordem durante o envio e recarga da ordem após sucesso', async () => {
    const slow = deferred<ReturnType<typeof okResult>>()
    const gateway = createFakeProductionGateway({
      planOrder: () => slow.promise as never,
      getOrder: okResult(plannedOrder({ revision: 3 })),
    })
    const { store } = await setup(gateway)
    const pending = store.dispatch(planOrder({ id: ORDER_ID, revision: 2 }))
    expect(store.getState().productionOrders.writing[ORDER_ID]).toBe(true)
    slow.resolve(okResult(plannedOrder()))
    await pending
    expect(store.getState().productionOrders.writing[ORDER_ID]).toBeUndefined()
    expect(gateway.calls.planOrder).toEqual([[ORDER_ID, 2]])
    expect(gateway.calls.getOrder).toHaveLength(1)
    expect(store.getState().productionOrders.orders[ORDER_ID]?.value?.revision).toBe(3)
    // Planejada: a disponibilidade é recarregada junto.
    expect(gateway.calls.getAvailability).toHaveLength(1)
  })

  it('updateOrder e refreshSpecification enviam a revisão e recarregam a ordem', async () => {
    const gateway = createFakeProductionGateway()
    const { store } = await setup(gateway)
    await store.dispatch(
      updateOrder({
        id: ORDER_ID,
        request: { revision: 1, quantity: 12, dueDate: null, note: null },
      }),
    )
    await store.dispatch(refreshSpecification({ id: ORDER_ID, revision: 2 }))
    expect(gateway.calls.updateOrder[0]).toEqual([
      ORDER_ID,
      { revision: 1, quantity: 12, dueDate: null, note: null },
    ])
    expect(gateway.calls.refreshSpecification).toEqual([[ORDER_ID, 2]])
    expect(gateway.calls.getOrder).toHaveLength(2)
    // Rascunho: sem consulta de disponibilidade.
    expect(gateway.calls.getAvailability).toHaveLength(0)
  })

  it('stale_revision recarrega a ordem e rejeita com o código', async () => {
    const gateway = createFakeProductionGateway({
      updateOrder: failResult('conflict', 'stale_revision'),
      getOrder: okResult(order({ revision: 5 })),
    })
    const { store } = await setup(gateway)
    const result = await store.dispatch(
      updateOrder({
        id: ORDER_ID,
        request: { revision: 1, quantity: 12, dueDate: null, note: null },
      }),
    )
    expect(result.payload).toEqual({ kind: 'conflict', code: 'stale_revision' })
    expect(gateway.calls.getOrder).toHaveLength(1)
    expect(store.getState().productionOrders.orders[ORDER_ID]?.value?.revision).toBe(5)
    expect(store.getState().productionOrders.writing[ORDER_ID]).toBeUndefined()
  })

  it('falha de rede não recarrega nem repete', async () => {
    const gateway = createFakeProductionGateway({ planOrder: failResult('network') })
    const { store } = await setup(gateway)
    await store.dispatch(planOrder({ id: ORDER_ID, revision: 1 }))
    expect(gateway.calls.planOrder).toHaveLength(1)
    expect(gateway.calls.getOrder).toHaveLength(0)
  })

  it('liberar: sucesso recarrega ordem e disponibilidade; insufficient_availability recarrega a disponibilidade', async () => {
    const gateway = createFakeProductionGateway({
      releaseOrder: okResult(plannedOrder({ status: 'released' })),
      getOrder: okResult(plannedOrder({ status: 'released' })),
    })
    const { store } = await setup(gateway)
    await store.dispatch(releaseOrder({ id: ORDER_ID }))
    expect(gateway.calls.getOrder).toHaveLength(1)
    expect(gateway.calls.getAvailability).toHaveLength(1)
    gateway.respond('releaseOrder', failResult('conflict', 'insufficient_availability'))
    await store.dispatch(releaseOrder({ id: ORDER_ID }))
    expect(gateway.calls.getAvailability).toHaveLength(2)
    expect(gateway.calls.getOrder).toHaveLength(2)
  })

  it('cancelar envia o motivo e recarrega só a ordem', async () => {
    const gateway = createFakeProductionGateway({
      getOrder: okResult(plannedOrder({ status: 'cancelled' })),
    })
    const { store } = await setup(gateway)
    await store.dispatch(cancelOrder({ id: ORDER_ID, reason: 'Sem pedido' }))
    expect(gateway.calls.cancelOrder).toEqual([[ORDER_ID, 'Sem pedido']])
    expect(gateway.calls.getOrder).toHaveLength(1)
    expect(gateway.calls.getAvailability).toHaveLength(0)
  })

  it('iniciar, pausar e retomar recarregam a ordem', async () => {
    const gateway = createFakeProductionGateway({
      getOrder: okResult(inProgressOrder()),
    })
    const { store } = await setup(gateway)
    await store.dispatch(startOrder({ id: ORDER_ID }))
    await store.dispatch(pauseOrder({ id: ORDER_ID, reason: 'Falta de linha' }))
    await store.dispatch(resumeOrder({ id: ORDER_ID }))
    expect(gateway.calls.startOrder).toEqual([[ORDER_ID]])
    expect(gateway.calls.pauseOrder).toEqual([[ORDER_ID, 'Falta de linha']])
    expect(gateway.calls.resumeOrder).toEqual([[ORDER_ID]])
    expect(gateway.calls.getOrder).toHaveLength(3)
  })

  it.each(['start', 'pause', 'resume', 'complete'] as const)(
    'operação %s: envia a ação e recarrega a ordem',
    async (action) => {
      const gateway = createFakeProductionGateway({ getOrder: okResult(inProgressOrder()) })
      const { store } = await setup(gateway)
      await store.dispatch(operationTransition({ id: ORDER_ID, operationId: OPERATION_ID, action }))
      expect(gateway.calls.operationTransition).toEqual([[ORDER_ID, OPERATION_ID, action]])
      expect(gateway.calls.getOrder).toHaveLength(1)
    },
  )

  it.each(['order_not_in_progress', 'invalid_transition'] as const)(
    'operação com %s recarrega a ordem',
    async (code) => {
      const gateway = createFakeProductionGateway({
        operationTransition: failResult('conflict', code),
        getOrder: okResult(order({ status: 'paused' })),
      })
      const { store } = await setup(gateway)
      const result = await store.dispatch(
        operationTransition({ id: ORDER_ID, operationId: OPERATION_ID, action: 'start' }),
      )
      expect(result.payload).toEqual({ kind: 'conflict', code })
      expect(gateway.calls.getOrder).toHaveLength(1)
    },
  )

  it('descarta o resultado depois da troca de loja e não recarrega', async () => {
    const slow = deferred<ReturnType<typeof okResult>>()
    const gateway = createFakeProductionGateway({ startOrder: () => slow.promise as never })
    const { store } = await setupProductionStore({ productionGateway: gateway, twoStores: true })
    const pending = store.dispatch(startOrder({ id: ORDER_ID }))
    const { selectTenant } = await import('../../identity/application/thunks')
    await store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    slow.resolve(okResult(order()))
    const result = await pending
    expect(result.meta).toMatchObject({ discarded: true })
    expect(gateway.calls.getOrder).toHaveLength(0)
  })
})
