import { describe, expect, it } from 'vitest'
import { consumption, inProgressOrder, ORDER_ID, output } from './testing/productionFixtures'
import { createFakeProductionGateway, failResult, okResult } from './testing/fakeProductionGateway'
import { setupProductionStore } from './testing/productionStore'
import {
  closeOrder,
  completeOrder,
  recordEntry,
  recordOutput,
  reverseEntry,
  reverseOutput,
} from './recordThunks'

const setup = (productionGateway = createFakeProductionGateway()) =>
  setupProductionStore({ productionGateway })

const request = {
  materialId: '11111111-1111-4111-8111-111111111111',
  quantity: '2.5',
  unitCode: 'm',
  isRework: false,
}

describe('recordEntry', () => {
  it('envia o pedido com a chave da intenção, uma vez, e recarrega lista, ordem e uso', async () => {
    const gateway = createFakeProductionGateway({ getOrder: okResult(inProgressOrder()) })
    const { store } = await setup(gateway)
    const result = await store.dispatch(
      recordEntry({ id: ORDER_ID, kind: 'consumption', key: 'k1', request, page: 1 }),
    )
    expect(result.meta.requestStatus).toBe('fulfilled')
    expect(gateway.calls.createRecord).toEqual([[ORDER_ID, 'consumption', 'k1', request]])
    expect(gateway.calls.listRecords).toHaveLength(1)
    expect(gateway.calls.listRecords[0].slice(0, 2)).toEqual([ORDER_ID, 'consumption'])
    expect(gateway.calls.getOrder).toHaveLength(1)
    expect(gateway.calls.getMaterialUsage).toHaveLength(1)
  })

  it('refugo e tempo não recarregam o uso de materiais', async () => {
    const gateway = createFakeProductionGateway()
    const { store } = await setup(gateway)
    await store.dispatch(
      recordEntry({
        id: ORDER_ID,
        kind: 'scrap',
        key: 'k2',
        request: { quantity: 1, reason: 'x' },
        page: 1,
      }),
    )
    expect(gateway.calls.getMaterialUsage).toHaveLength(0)
    expect(gateway.calls.listRecords).toHaveLength(1)
  })

  it('409 recarrega a ordem; insufficient_availability também a disponibilidade; sem repetir', async () => {
    const gateway = createFakeProductionGateway({
      createRecord: failResult('conflict', 'insufficient_availability'),
    })
    const { store } = await setup(gateway)
    const result = await store.dispatch(
      recordEntry({ id: ORDER_ID, kind: 'consumption', key: 'k1', request, page: 1 }),
    )
    expect(result.meta.requestStatus).toBe('rejected')
    expect(result.payload).toMatchObject({ kind: 'conflict', code: 'insufficient_availability' })
    expect(gateway.calls.createRecord).toHaveLength(1)
    expect(gateway.calls.getOrder).toHaveLength(1)
    expect(gateway.calls.getAvailability).toHaveLength(1)
  })

  it('falha de rede não recarrega nem repete', async () => {
    const gateway = createFakeProductionGateway({ createRecord: failResult('unavailable') })
    const { store } = await setup(gateway)
    await store.dispatch(
      recordEntry({ id: ORDER_ID, kind: 'consumption', key: 'k1', request, page: 1 }),
    )
    expect(gateway.calls.createRecord).toHaveLength(1)
    expect(gateway.calls.getOrder).toHaveLength(0)
    expect(gateway.calls.listRecords).toHaveLength(0)
  })
})

describe('reverseEntry', () => {
  it('envia motivo e chave, e recarrega lista, ordem e uso', async () => {
    const gateway = createFakeProductionGateway({
      reverseRecord: okResult(consumption()),
    })
    const { store } = await setup(gateway)
    const result = await store.dispatch(
      reverseEntry({
        id: ORDER_ID,
        kind: 'loss',
        entryId: 'e1',
        key: 'k9',
        reason: 'Erro',
        page: 2,
      }),
    )
    expect(result.meta.requestStatus).toBe('fulfilled')
    expect(gateway.calls.reverseRecord).toEqual([[ORDER_ID, 'loss', 'e1', 'k9', 'Erro']])
    expect(gateway.calls.listRecords[0][2]).toMatchObject({ offset: 50 })
    expect(gateway.calls.getMaterialUsage).toHaveLength(1)
  })

  it('already_reversed recarrega a lista e a ordem', async () => {
    const gateway = createFakeProductionGateway({
      reverseRecord: failResult('conflict', 'already_reversed'),
    })
    const { store } = await setup(gateway)
    await store.dispatch(
      reverseEntry({
        id: ORDER_ID,
        kind: 'labor',
        entryId: 'e1',
        key: 'k9',
        reason: 'Erro',
        page: 1,
      }),
    )
    expect(gateway.calls.listRecords).toHaveLength(1)
    expect(gateway.calls.getOrder).toHaveLength(1)
    expect(gateway.calls.getMaterialUsage).toHaveLength(0)
  })
})

describe('entregas', () => {
  it('recordOutput envia a chave e recarrega entregas e ordem', async () => {
    const gateway = createFakeProductionGateway({
      listOutputs: okResult({ items: [output()], total: 1 }),
    })
    const { store } = await setup(gateway)
    const result = await store.dispatch(
      recordOutput({ id: ORDER_ID, key: 'k3', quantity: 4, page: 1 }),
    )
    expect(result.meta.requestStatus).toBe('fulfilled')
    expect(gateway.calls.createOutput).toEqual([[ORDER_ID, 'k3', 4]])
    expect(gateway.calls.listOutputs).toHaveLength(1)
    expect(gateway.calls.getOrder).toHaveLength(1)
    expect(store.getState().productionRecords.outputs[ORDER_ID]?.value?.total).toBe(1)
  })

  it('output_exceeds_planned recarrega a ordem e rejeita sem repetir', async () => {
    const gateway = createFakeProductionGateway({
      createOutput: failResult('conflict', 'output_exceeds_planned'),
    })
    const { store } = await setup(gateway)
    const result = await store.dispatch(
      recordOutput({ id: ORDER_ID, key: 'k3', quantity: 400, page: 1 }),
    )
    expect(result.payload).toMatchObject({ code: 'output_exceeds_planned' })
    expect(gateway.calls.createOutput).toHaveLength(1)
    expect(gateway.calls.getOrder).toHaveLength(1)
  })

  it('reverseOutput envia motivo e chave; insufficient_stock recarrega entregas', async () => {
    const gateway = createFakeProductionGateway({
      reverseOutput: failResult('conflict', 'insufficient_stock'),
    })
    const { store } = await setup(gateway)
    await store.dispatch(
      reverseOutput({ id: ORDER_ID, entryId: 'e5', key: 'k4', reason: 'Defeito', page: 1 }),
    )
    expect(gateway.calls.reverseOutput).toEqual([[ORDER_ID, 'e5', 'k4', 'Defeito']])
    expect(gateway.calls.listOutputs).toHaveLength(1)
    expect(gateway.calls.getOrder).toHaveLength(1)
  })
})

describe('concluir e encerrar', () => {
  it('completeOrder envia o motivo (ou nada), marca writing e recarrega a ordem', async () => {
    const gateway = createFakeProductionGateway()
    const { store } = await setup(gateway)
    await store.dispatch(completeOrder({ id: ORDER_ID, reason: 'Faltou' }))
    await store.dispatch(completeOrder({ id: ORDER_ID, reason: null }))
    expect(gateway.calls.completeOrder).toEqual([
      [ORDER_ID, 'Faltou'],
      [ORDER_ID, undefined],
    ])
    expect(gateway.calls.getOrder.length).toBeGreaterThanOrEqual(2)
    expect(store.getState().productionOrders.writing[ORDER_ID]).toBeUndefined()
  })

  it('closeOrder envia a nota (ou nada); operations_not_completed rejeita com o código', async () => {
    const gateway = createFakeProductionGateway()
    const { store } = await setup(gateway)
    await store.dispatch(closeOrder({ id: ORDER_ID, note: 'Ok' }))
    await store.dispatch(closeOrder({ id: ORDER_ID, note: null }))
    expect(gateway.calls.closeOrder).toEqual([
      [ORDER_ID, 'Ok'],
      [ORDER_ID, undefined],
    ])
    gateway.respond('completeOrder', failResult('conflict', 'operations_not_completed'))
    const result = await store.dispatch(completeOrder({ id: ORDER_ID, reason: null }))
    expect(result.payload).toMatchObject({ code: 'operations_not_completed' })
  })
})
