import { describe, expect, it } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import { createRecordingStore } from '../../identity/application/testing/recordingStore'
import { tenantContextReset } from '../../identity/state/events'
import {
  createFakeMaterialGateway,
  material,
  materials,
  paginateMaterials,
} from '../../materials/application/testing/fakeMaterialGateway'
import type { VariantCosts } from '../domain/variantCosts'
import type { Result } from './ports'
import { failResult, okResult } from './testing/fakeCategoryGateway'
import { createFakeVariantCostGateway, variantCosts } from './testing/fakeVariantCostGateway'
import {
  COST_MATERIALS_MAX_PAGES,
  COST_MATERIALS_PAGE_SIZE,
  loadCostMaterialOptions,
  loadVariantCosts,
  saveVariantCosts,
} from './variantCostThunks'

const input = {
  materials: [{ materialId: 'm1', quantity: '1.5' }],
  laborCost: '12.00',
  machineCost: '0',
  lossPercent: '10',
}

describe('loadVariantCosts', () => {
  it('devolve a ficha e usa o sinal do escopo', async () => {
    const costs = variantCosts({ variantId: 'v1' })
    const variantCostGateway = createFakeVariantCostGateway({ get: okResult(costs) })
    const { store, deps } = createRecordingStore({ variantCostGateway })
    const result = await store.dispatch(loadVariantCosts({ variantId: 'v1' }))
    expect(result.payload).toEqual(costs)
    expect(variantCostGateway.calls.get).toEqual([
      { variantId: 'v1', signal: deps.requestScope.signal() },
    ])
  })

  it.each(['not_found', 'network', 'unavailable'] as const)(
    '%s rejeita com o erro',
    async (kind) => {
      const variantCostGateway = createFakeVariantCostGateway({ get: failResult(kind) })
      const { store } = createRecordingStore({ variantCostGateway })
      const result = await store.dispatch(loadVariantCosts({ variantId: 'v1' }))
      expect(result.payload).toEqual({ kind })
      expect(result.meta).toMatchObject({ requestStatus: 'rejected', discarded: false })
    },
  )

  it('descarta o resultado quando o contexto da loja muda durante a chamada', async () => {
    const pending = deferred<Result<VariantCosts>>()
    const variantCostGateway = createFakeVariantCostGateway({ get: () => pending.promise })
    const { store } = createRecordingStore({ variantCostGateway })
    const running = store.dispatch(loadVariantCosts({ variantId: 'v1' }))
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    pending.resolve(okResult(variantCosts()))
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})

describe('saveVariantCosts', () => {
  it('envia a ficha uma única vez', async () => {
    const variantCostGateway = createFakeVariantCostGateway()
    const { store } = createRecordingStore({ variantCostGateway })
    const result = await store.dispatch(saveVariantCosts({ variantId: 'v1', input }))
    expect(result.meta).toMatchObject({ requestStatus: 'fulfilled' })
    expect(variantCostGateway.calls.save).toEqual([{ variantId: 'v1', input }])
  })

  it.each(['validation', 'not_found', 'network'] as const)(
    '%s rejeita sem repetir o envio',
    async (kind) => {
      const variantCostGateway = createFakeVariantCostGateway({ save: failResult(kind) })
      const { store } = createRecordingStore({ variantCostGateway })
      const result = await store.dispatch(saveVariantCosts({ variantId: 'v1', input }))
      expect(result.payload).toEqual({ kind })
      expect(variantCostGateway.calls.save).toHaveLength(1)
    },
  )
})

describe('loadCostMaterialOptions', () => {
  it('lista só os ativos, em páginas de 100, até uma página incompleta', async () => {
    const all = materials(130)
    const materialGateway = createFakeMaterialGateway({ list: paginateMaterials(all) })
    const { store } = createRecordingStore({ materialGateway })
    const result = await store.dispatch(loadCostMaterialOptions())
    expect(result.payload).toMatchObject({ truncated: false })
    const payload = result.payload as { items: unknown[] }
    expect(payload.items).toHaveLength(130)
    expect(payload.items[0]).toEqual({ id: all[0].id, name: all[0].name, baseUnit: 'm' })
    expect(
      materialGateway.calls.list.map(({ limit, offset, status }) => [limit, offset, status]),
    ).toEqual([
      [COST_MATERIALS_PAGE_SIZE, 0, 'active'],
      [COST_MATERIALS_PAGE_SIZE, 100, 'active'],
    ])
  })

  it('para no teto e indica a lista truncada', async () => {
    const materialGateway = createFakeMaterialGateway({
      list: okResult(Array.from({ length: COST_MATERIALS_PAGE_SIZE }, () => material())),
    })
    const { store } = createRecordingStore({ materialGateway })
    const result = await store.dispatch(loadCostMaterialOptions())
    expect(result.payload).toMatchObject({ truncated: true })
    expect(materialGateway.calls.list).toHaveLength(COST_MATERIALS_MAX_PAGES)
  })

  it('falha rejeita com o erro', async () => {
    const materialGateway = createFakeMaterialGateway({ list: failResult('forbidden') })
    const { store } = createRecordingStore({ materialGateway })
    const result = await store.dispatch(loadCostMaterialOptions())
    expect(result.payload).toEqual({ kind: 'forbidden' })
  })
})
