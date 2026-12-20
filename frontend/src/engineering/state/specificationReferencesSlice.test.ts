import type { UnknownAction } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { material } from '../../materials/application/testing/fakeMaterialGateway'
import { machine, workCenter } from '../../resources/application/testing/fakeResourceGateways'
import {
  loadMachineReferences,
  loadMaterialReferences,
  loadWorkCenterReferences,
} from '../application/referenceThunks'
import {
  initialSpecificationReferencesState,
  specificationReferencesSlice,
  type SpecificationReferencesState,
} from './specificationReferencesSlice'

const reducer = specificationReferencesSlice.reducer
const reduce = (
  actions: UnknownAction[],
  state: SpecificationReferencesState = initialSpecificationReferencesState,
) => actions.reduce(reducer, state)

describe('índices de referência', () => {
  it('estado inicial: três índices ociosos e vazios', () => {
    for (const key of ['materials', 'workCenters', 'machines'] as const) {
      expect(initialSpecificationReferencesState[key]).toEqual({
        items: [],
        truncated: false,
        load: 'idle',
        error: null,
        requestId: null,
      })
    }
  })

  it('materiais: carrega com truncated', () => {
    const state = reduce([
      loadMaterialReferences.pending('m1', undefined),
      loadMaterialReferences.fulfilled({ items: [material()], truncated: true }, 'm1', undefined),
    ])
    expect(state.materials).toMatchObject({ load: 'ready', truncated: true })
    expect(state.materials.items).toEqual([material()])
    expect(state.workCenters.load).toBe('idle')
  })

  it('centros e máquinas: carregam de forma independente', () => {
    const state = reduce([
      loadWorkCenterReferences.pending('c1', undefined),
      loadMachineReferences.pending('q1', undefined),
      loadWorkCenterReferences.fulfilled(
        { items: [workCenter()], truncated: false },
        'c1',
        undefined,
      ),
      loadMachineReferences.fulfilled({ items: [machine()], truncated: false }, 'q1', undefined),
    ])
    expect(state.workCenters.items).toEqual([workCenter()])
    expect(state.machines.items).toEqual([machine()])
  })

  it('ignora requestId obsoleto', () => {
    const state = reduce([
      loadMaterialReferences.pending('m1', undefined),
      loadMaterialReferences.pending('m2', undefined),
      loadMaterialReferences.fulfilled({ items: [material()], truncated: false }, 'm1', undefined),
    ])
    expect(state.materials.load).toBe('loading')
    expect(state.materials.items).toEqual([])
  })

  it('falha guarda o erro; descartada é ignorada', () => {
    const failed = reduce([
      loadMachineReferences.pending('q1', undefined),
      loadMachineReferences.rejected(
        null,
        'q1',
        undefined,
        { kind: 'network' },
        { discarded: false },
      ),
    ])
    expect(failed.machines).toMatchObject({ load: 'failed', error: { kind: 'network' } })
    const discarded = reduce([
      loadMachineReferences.pending('q1', undefined),
      loadMachineReferences.rejected(
        null,
        'q1',
        undefined,
        { kind: 'unexpected' },
        { discarded: true },
      ),
    ])
    expect(discarded.machines.load).toBe('loading')
  })

  it('troca de loja e fim de sessão voltam ao estado inicial', () => {
    const loaded = reduce([
      loadMaterialReferences.pending('m1', undefined),
      loadMaterialReferences.fulfilled({ items: [material()], truncated: false }, 'm1', undefined),
    ])
    expect(reducer(loaded, tenantContextReset({ reason: 'switch' }))).toEqual(
      initialSpecificationReferencesState,
    )
    expect(reducer(loaded, sessionEnded({ reason: 'expired' }))).toEqual(
      initialSpecificationReferencesState,
    )
  })
})
