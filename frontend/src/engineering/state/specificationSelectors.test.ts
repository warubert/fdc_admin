import { describe, expect, it } from 'vitest'
import { material } from '../../materials/application/testing/fakeMaterialGateway'
import { machine, workCenter } from '../../resources/application/testing/fakeResourceGateways'
import { setupEngineeringStore } from '../application/testing/engineeringStore'
import { MACHINE_A, summary, version } from '../application/testing/fakeSpecificationGateway'
import {
  loadMachineReferences,
  loadMaterialReferences,
  loadWorkCenterReferences,
} from '../application/referenceThunks'
import {
  loadCurrentVersion,
  loadVersion,
  loadVersionPage,
} from '../application/specificationThunks'
import {
  selectCanManageSpecifications,
  selectCanReadSpecifications,
  selectCurrentVersion,
  selectHasOpenDraft,
  selectMachineOptions,
  selectMaterialOptions,
  selectOpenVersion,
  selectReferenceLookup,
  selectVersionList,
  selectWorkCenterOptions,
} from './specificationSelectors'
import {
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
} from '../../resources/application/testing/fakeResourceGateways'
import {
  createFakeMaterialGateway,
  okResult as materialOk,
} from '../../materials/application/testing/fakeMaterialGateway'
import {
  createFakeSpecificationGateway,
  okResult,
} from '../application/testing/fakeSpecificationGateway'

describe('permissões', () => {
  it('leitura e gestão pelas permissões da loja ativa', async () => {
    const all = await setupEngineeringStore()
    expect(selectCanReadSpecifications(all.store.getState())).toBe(true)
    expect(selectCanManageSpecifications(all.store.getState())).toBe(true)
    const auditor = await setupEngineeringStore({
      permissions: ['catalog.products.read', 'engineering.read'],
    })
    expect(selectCanReadSpecifications(auditor.store.getState())).toBe(true)
    expect(selectCanManageSpecifications(auditor.store.getState())).toBe(false)
    const catalog = await setupEngineeringStore({ permissions: ['catalog.products.read'] })
    expect(selectCanReadSpecifications(catalog.store.getState())).toBe(false)
  })
})

describe('estado da ficha', () => {
  it('lista, vigente, versão aberta e rascunho aberto', async () => {
    const specificationGateway = createFakeSpecificationGateway({
      listVersions: okResult([
        summary({ id: 'a', status: 'approved' }),
        summary({ id: 'b', status: 'draft' }),
      ]),
      getCurrent: okResult(version({ id: 'a', status: 'approved' })),
    })
    const { store } = await setupEngineeringStore({ specificationGateway })
    expect(selectHasOpenDraft(store.getState())).toBe(false)
    await store.dispatch(loadVersionPage({ variantId: 'v', page: 1 }))
    await store.dispatch(loadCurrentVersion({ variantId: 'v' }))
    await store.dispatch(loadVersion({ id: 'b' }))
    expect(selectVersionList(store.getState()).items).toHaveLength(2)
    expect(selectCurrentVersion(store.getState()).version?.id).toBe('a')
    expect(selectOpenVersion(store.getState()).value?.id).toBe('b')
    expect(selectHasOpenDraft(store.getState())).toBe(true)
  })
})

const loadReferences = async () => {
  const materialGateway = createFakeMaterialGateway({
    list: materialOk([
      material({ id: 'm-b', name: 'Zíper', status: 'active' }),
      material({ id: 'm-a', name: 'Algodão', status: 'active' }),
      material({ id: 'm-i', name: 'Botão antigo', status: 'inactive' }),
      material({ id: 'm-j', name: 'Linha antiga', status: 'inactive' }),
    ]),
  })
  const workCenterGateway = createFakeWorkCenterGateway({
    list: {
      ok: true,
      value: [
        workCenter({ id: 'c-1', code: 'COST', name: 'Costura' }),
        workCenter({ id: 'c-2', code: 'CORT', name: 'Corte' }),
        workCenter({ id: 'c-3', code: 'ANTI', name: 'Antigo', status: 'inactive' }),
      ],
    },
  })
  const machineGateway = createFakeMachineGateway({
    list: {
      ok: true,
      value: [
        machine({ id: MACHINE_A, code: 'RT1', name: 'Reta 1', workCenterId: 'c-1' }),
        machine({
          id: 'q-2',
          code: 'RT2',
          name: 'Reta 2',
          workCenterId: 'c-1',
          status: 'inactive',
        }),
        machine({ id: 'q-3', code: 'OV1', name: 'Overlock', workCenterId: 'c-2' }),
      ],
    },
  })
  const { store } = await setupEngineeringStore({
    materialGateway,
    workCenterGateway,
    machineGateway,
  })
  await store.dispatch(loadMaterialReferences())
  await store.dispatch(loadWorkCenterReferences())
  await store.dispatch(loadMachineReferences())
  return store
}

describe('referências', () => {
  it('lookup: texto e estado de cada referência', async () => {
    const store = await loadReferences()
    const lookup = selectReferenceLookup(store.getState())
    expect(lookup.materials.get('m-a')).toEqual({ text: 'Algodão', active: true })
    expect(lookup.materials.get('m-i')).toEqual({ text: 'Botão antigo', active: false })
    expect(lookup.workCenters.get('c-1')).toEqual({ text: 'COST — Costura', active: true })
    expect(lookup.machines.get('q-2')).toEqual({ text: 'RT2 — Reta 2', active: false })
    expect(lookup.materials.get('x')).toBeUndefined()
  })

  it('lookup é memoizado enquanto os índices não mudam', async () => {
    const store = await loadReferences()
    expect(selectReferenceLookup(store.getState())).toBe(selectReferenceLookup(store.getState()))
  })

  it('opções de material: ativos mais o atual inativo, por nome', async () => {
    const store = await loadReferences()
    expect(selectMaterialOptions(store.getState(), null).map((option) => option.id)).toEqual([
      'm-a',
      'm-b',
    ])
    const withCurrent = selectMaterialOptions(store.getState(), 'm-i')
    expect(withCurrent.map((option) => option.id)).toEqual(['m-a', 'm-i', 'm-b'])
    expect(withCurrent.find((option) => option.id === 'm-i')?.inactive).toBe(true)
  })

  it('opções de centro: ativos mais o atual, por código', async () => {
    const store = await loadReferences()
    expect(selectWorkCenterOptions(store.getState(), null).map((option) => option.id)).toEqual([
      'c-2',
      'c-1',
    ])
    expect(selectWorkCenterOptions(store.getState(), 'c-3').map((option) => option.id)).toEqual([
      'c-3',
      'c-2',
      'c-1',
    ])
  })

  it('opções de máquina: ativas do centro mais a atual', async () => {
    const store = await loadReferences()
    expect(selectMachineOptions(store.getState(), 'c-1', null).map((o) => o.id)).toEqual([
      MACHINE_A,
    ])
    expect(selectMachineOptions(store.getState(), 'c-1', 'q-2').map((o) => o.id)).toEqual([
      MACHINE_A,
      'q-2',
    ])
    expect(selectMachineOptions(store.getState(), 'c-2', null).map((o) => o.id)).toEqual(['q-3'])
    expect(selectMachineOptions(store.getState(), null, null)).toEqual([])
  })
})
