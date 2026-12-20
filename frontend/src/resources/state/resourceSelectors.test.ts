import { describe, expect, it } from 'vitest'
import { loadWorkCenterPage } from '../application/workCenterThunks'
import { workCenters } from '../application/testing/fakeResourceGateways'
import { setupResourcesStore } from '../application/testing/resourcesStore'
import {
  selectCanManageEmployees,
  selectCanManageRates,
  selectCanManageResources,
  selectCanReadEmployees,
  selectCanReadRates,
  selectCanReadResources,
  selectCurrentWorkCenter,
  selectWorkCenterList,
  selectWorkCenterListRequired,
} from './resourceSelectors'

describe('permissões da loja ativa', () => {
  it('escritor vê tudo', async () => {
    const { store } = await setupResourcesStore()
    const state = store.getState()
    expect([
      selectCanReadResources(state),
      selectCanManageResources(state),
      selectCanReadEmployees(state),
      selectCanManageEmployees(state),
      selectCanReadRates(state),
      selectCanManageRates(state),
    ]).toEqual([true, true, true, true, true, true])
  })

  it('somente leitura de recursos e custos não escreve', async () => {
    const { store } = await setupResourcesStore({
      permissions: ['resources.read', 'inventory.costs.read'],
    })
    const state = store.getState()
    expect([
      selectCanReadResources(state),
      selectCanManageResources(state),
      selectCanReadEmployees(state),
      selectCanReadRates(state),
      selectCanManageRates(state),
    ]).toEqual([true, false, false, true, false])
  })
})

describe('centros', () => {
  it('expõe lista, centro aberto e indicador de volta à lista', async () => {
    const { store } = await setupResourcesStore()
    await store.dispatch(loadWorkCenterPage({ page: 1, status: null }))
    expect(selectWorkCenterList(store.getState()).load).toBe('ready')
    expect(selectCurrentWorkCenter(store.getState()).item).toBeNull()
    expect(selectWorkCenterListRequired(store.getState())).toBe(false)
    expect(workCenters(1)).toHaveLength(1)
  })
})
