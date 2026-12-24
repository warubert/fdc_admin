import { describe, expect, it } from 'vitest'
import {
  createFakeValuationGateway,
  MATERIAL_ID,
  VARIANT_ID,
} from '../application/testing/fakeValuationGateway'
import { setupValuationStore } from '../application/testing/valuationStore'
import { loadItemValuation, loadValuationEntries } from '../application/valuationThunks'
import {
  selectCanReadItemValuation,
  selectCanWriteItemValuation,
  selectItemEntries,
  selectItemValuation,
  selectValuationList,
  selectTenantTotals,
} from './valuationSelectors'

describe('permissões', () => {
  it('ler exige estoque e custo; escrever exige ajuste de estoque e custo', async () => {
    const full = await setupValuationStore()
    expect(selectCanReadItemValuation(full.store.getState())).toBe(true)
    expect(selectCanWriteItemValuation(full.store.getState())).toBe(true)

    const read = await setupValuationStore({
      permissions: ['inventory.stock.read', 'inventory.costs.read'],
    })
    expect(selectCanReadItemValuation(read.store.getState())).toBe(true)
    expect(selectCanWriteItemValuation(read.store.getState())).toBe(false)

    const noCosts = await setupValuationStore({
      permissions: ['inventory.stock.read', 'inventory.stock.adjust'],
    })
    expect(selectCanReadItemValuation(noCosts.store.getState())).toBe(false)
    expect(selectCanWriteItemValuation(noCosts.store.getState())).toBe(false)

    const noStock = await setupValuationStore({ permissions: ['inventory.costs.read'] })
    expect(selectCanReadItemValuation(noStock.store.getState())).toBe(false)
  })
})

describe('estado', () => {
  it('itens e histórico sem consulta são "idle", com referência estável', async () => {
    const { store } = await setupValuationStore()
    const state = store.getState()
    expect(selectItemValuation(state, 'material', MATERIAL_ID)).toEqual({ status: 'idle' })
    expect(selectItemValuation(state, 'material', MATERIAL_ID)).toBe(
      selectItemValuation(state, 'variant', VARIANT_ID),
    )
    expect(selectItemEntries(state, 'material', MATERIAL_ID)).toEqual({ status: 'idle' })
    expect(selectTenantTotals(state)).toEqual({ status: 'idle' })
    expect(selectValuationList(state)).toEqual({ status: 'idle' })
  })

  it('separa material e variante pela chave', async () => {
    const { store } = await setupValuationStore({
      valuationGateway: createFakeValuationGateway(),
    })
    await store.dispatch(loadItemValuation({ kind: 'material', itemId: MATERIAL_ID }))
    await store.dispatch(loadValuationEntries({ kind: 'material', itemId: MATERIAL_ID, page: 1 }))
    const state = store.getState()
    expect(selectItemValuation(state, 'material', MATERIAL_ID).status).toBe('ready')
    expect(selectItemValuation(state, 'variant', MATERIAL_ID).status).toBe('idle')
    expect(selectItemEntries(state, 'material', MATERIAL_ID).status).toBe('ready')
    expect(selectItemEntries(state, 'variant', MATERIAL_ID).status).toBe('idle')
  })
})
