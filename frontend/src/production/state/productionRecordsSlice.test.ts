import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadOutputs, loadRecords } from '../application/recordThunks'
import {
  createFakeProductionGateway,
  failResult,
  okResult,
} from '../application/testing/fakeProductionGateway'
import { ORDER_ID, consumption, output } from '../application/testing/productionFixtures'
import { setupProductionStore } from '../application/testing/productionStore'
import {
  initialProductionRecordsState,
  productionRecordsSlice,
  recordsKey,
  type ProductionRecordsState,
} from './productionRecordsSlice'

const reducer = productionRecordsSlice.reducer

describe('slice productionRecords', () => {
  it('estado inicial vazio', () => {
    expect(initialProductionRecordsState).toEqual({ records: {}, outputs: {} })
    expect(reducer(undefined, { type: 'qualquer' })).toEqual(initialProductionRecordsState)
  })

  const dirty: ProductionRecordsState = {
    records: { [recordsKey(ORDER_ID, 'loss')]: { status: 'loading', requestId: 'r1' } },
    outputs: { [ORDER_ID]: { status: 'failed', error: { kind: 'network' } } },
  }

  it.each([
    ['troca de loja', tenantContextReset({ reason: 'switch' })],
    ['fim da sessão', sessionEnded({ reason: 'logout' })],
  ])('%s volta ao estado inicial', (_, action) => {
    expect(reducer(dirty, action)).toEqual(initialProductionRecordsState)
  })

  it('carrega por ordem e tipo, com hasNext só na página cheia', async () => {
    const gateway = createFakeProductionGateway({
      listRecords: okResult(Array.from({ length: 50 }, () => consumption())),
    })
    const { store } = await setupProductionStore({ productionGateway: gateway })
    await store.dispatch(loadRecords({ orderId: ORDER_ID, kind: 'consumption', page: 1 }))
    const entry = store.getState().productionRecords.records[recordsKey(ORDER_ID, 'consumption')]
    expect(entry).toMatchObject({ status: 'ready', value: { page: 1, hasNext: true } })
    expect(gateway.calls.listRecords[0].slice(0, 3)).toEqual([
      ORDER_ID,
      'consumption',
      { limit: 50, offset: 0 },
    ])
    expect(gateway.calls.listRecords[0][3]).toBeInstanceOf(AbortSignal)
  })

  it('entregas usam o total da resposta', async () => {
    const gateway = createFakeProductionGateway({
      listOutputs: okResult({ items: [output()], total: 120 }),
    })
    const { store } = await setupProductionStore({ productionGateway: gateway })
    await store.dispatch(loadOutputs({ orderId: ORDER_ID, page: 1 }))
    expect(store.getState().productionRecords.outputs[ORDER_ID]?.value).toMatchObject({
      total: 120,
      hasNext: true,
    })
    gateway.respond('listOutputs', okResult({ items: [output()], total: 1 }))
    await store.dispatch(loadOutputs({ orderId: ORDER_ID, page: 1 }))
    expect(store.getState().productionRecords.outputs[ORDER_ID]?.value?.hasNext).toBe(false)
  })

  it('falha guarda o erro', async () => {
    const gateway = createFakeProductionGateway({ listRecords: failResult('unavailable') })
    const { store } = await setupProductionStore({ productionGateway: gateway })
    await store.dispatch(loadRecords({ orderId: ORDER_ID, kind: 'scrap', page: 1 }))
    expect(store.getState().productionRecords.records[recordsKey(ORDER_ID, 'scrap')]).toMatchObject(
      { status: 'failed', error: { kind: 'unavailable' } },
    )
  })
})
