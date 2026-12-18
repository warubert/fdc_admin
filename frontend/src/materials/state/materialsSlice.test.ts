import type { UnknownAction } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  changeMaterialStatus,
  createMaterial,
  enableConversion,
  loadMaterial,
  loadMaterialPage,
  loadMaterialUnits,
  removeConversion,
  updateMaterial,
} from '../application/materialThunks'
import {
  conversion,
  MATERIAL_ID,
  material,
  materialDetails,
  UNITS,
} from '../application/testing/fakeMaterialGateway'
import {
  initialMaterialsState,
  materialListApplied,
  materialNoticeShown,
  materialsFirstPageApplied,
  materialsSlice,
  type MaterialsState,
} from './materialsSlice'

const reducer = materialsSlice.reducer
const reduce = (actions: UnknownAction[], state: MaterialsState = initialMaterialsState) =>
  actions.reduce(reducer, state)

const arg = { id: MATERIAL_ID }
const open = (details = materialDetails({}, [conversion()])) =>
  reduce([loadMaterial.pending('r1', arg), loadMaterial.fulfilled(details, 'r1', arg)])

describe('estado inicial', () => {
  it('começa vazio', () => {
    const state = reducer(undefined, { type: '@@init' })
    expect(state).toEqual(initialMaterialsState)
    expect(state.listRequired).toBe(false)
    expect(state.page.firstPageRequired).toBe(false)
  })
})

describe('contexto', () => {
  const loaded = reduce([
    loadMaterialPage.pending('p1', { page: 2, status: 'active' }),
    loadMaterialPage.fulfilled([material()], 'p1', { page: 2, status: 'active' }),
  ])

  it('troca de loja limpa e liga firstPageRequired e listRequired', () => {
    const state = reducer(loaded, tenantContextReset({ reason: 'switch' }))
    expect(state.page).toMatchObject({ items: [], firstPageRequired: true, status: 'idle' })
    expect(state.listRequired).toBe(true)
    expect(reducer(state, materialsFirstPageApplied()).page.firstPageRequired).toBe(false)
    expect(reducer(state, materialListApplied()).listRequired).toBe(false)
  })

  it('perda de loja limpa sem ligar os indicadores', () => {
    const state = reducer(loaded, tenantContextReset({ reason: 'lost' }))
    expect(state.page.items).toEqual([])
    expect(state.listRequired).toBe(false)
    expect(state.page.firstPageRequired).toBe(false)
  })

  it('fim da sessão limpa tudo', () => {
    expect(reducer(open(), sessionEnded({ reason: 'logout' }))).toEqual(initialMaterialsState)
  })
})

describe('unidades e página', () => {
  it('guarda as unidades do pedido atual', () => {
    const state = reduce([
      loadMaterialUnits.pending('u1'),
      loadMaterialUnits.fulfilled(UNITS, 'u1'),
    ])
    expect(state.units).toMatchObject({ status: 'ready', items: UNITS })
    const failed = reduce([
      loadMaterialUnits.pending('u1'),
      loadMaterialUnits.rejected(null, 'u1', undefined, { kind: 'network' }, { discarded: false }),
    ])
    expect(failed.units).toMatchObject({ status: 'failed', error: { kind: 'network' } })
  })

  it('guarda página e filtro, ignorando pedido antigo', () => {
    const state = reduce([
      loadMaterialPage.pending('p1', { page: 1, status: null }),
      loadMaterialPage.pending('p2', { page: 2, status: 'inactive' }),
      loadMaterialPage.fulfilled([material()], 'p1', { page: 1, status: null }),
    ])
    expect(state.page).toMatchObject({
      number: 2,
      filter: 'inactive',
      items: [],
      status: 'loading',
    })
    const ready = reduce(
      [loadMaterialPage.fulfilled([material()], 'p2', { page: 2, status: 'inactive' })],
      state,
    )
    expect(ready.page).toMatchObject({ status: 'ready' })
    expect(ready.page.items).toHaveLength(1)
  })

  it('falha descartada não altera a página', () => {
    const state = reduce([
      loadMaterialPage.pending('p1', { page: 1, status: null }),
      loadMaterialPage.rejected(
        null,
        'p1',
        { page: 1, status: null },
        { kind: 'network' },
        { discarded: true },
      ),
    ])
    expect(state.page.status).toBe('loading')
  })
})

describe('material aberto', () => {
  it('guarda os detalhes e limpa ao trocar de material', () => {
    const state = open()
    expect(state.current).toMatchObject({ id: MATERIAL_ID, status: 'ready' })
    const other = { id: '22222222-2222-4222-8222-222222222222' }
    expect(reducer(state, loadMaterial.pending('r2', other)).current.details).toBeNull()
    expect(reducer(state, loadMaterial.pending('r2', arg)).current.details).not.toBeNull()
  })

  it('not_found limpa os detalhes e guarda o erro', () => {
    const state = reduce(
      [
        loadMaterial.pending('r2', arg),
        loadMaterial.rejected(null, 'r2', arg, { kind: 'not_found' }, { discarded: false }),
      ],
      open(),
    )
    expect(state.current).toMatchObject({
      status: 'failed',
      details: null,
      error: { kind: 'not_found' },
    })
  })

  it('substitui o material aberto e o item da página nas mutações', () => {
    const listed = reduce(
      [
        loadMaterialPage.pending('p1', { page: 1, status: null }),
        loadMaterialPage.fulfilled([material()], 'p1', { page: 1, status: null }),
      ],
      open(),
    )
    const renamed = materialDetails({ name: 'Renomeado' }, [conversion()])
    const afterUpdate = reducer(
      listed,
      updateMaterial.fulfilled(renamed, 'r', {
        id: MATERIAL_ID,
        input: { name: 'Renomeado', categoryId: 'c' },
      }),
    )
    expect(afterUpdate.current.details?.material.name).toBe('Renomeado')
    expect(afterUpdate.page.items[0].name).toBe('Renomeado')
    const inactive = materialDetails({ status: 'inactive' }, [conversion()])
    const afterStatus = reducer(
      afterUpdate,
      changeMaterialStatus.fulfilled(inactive, 'r', { id: MATERIAL_ID, status: 'inactive' }),
    )
    expect(afterStatus.current.details?.material.status).toBe('inactive')
    expect(afterStatus.page.items[0].status).toBe('inactive')
  })

  it('não substitui o material aberto de outro id', () => {
    const other = materialDetails({ id: '22222222-2222-4222-8222-222222222222', name: 'Outro' })
    const state = reducer(
      open(),
      updateMaterial.fulfilled(other, 'r', {
        id: other.material.id,
        input: { name: 'Outro', categoryId: 'c' },
      }),
    )
    expect(state.current.details?.material.name).toBe('Tecido algodão')
  })

  it('anexa e retira conversões do material aberto', () => {
    const cm = conversion({ unitCode: 'cm', factorToBase: '0.010000' })
    const added = reducer(
      open(),
      enableConversion.fulfilled(cm, 'r', { id: MATERIAL_ID, unitCode: 'cm' }),
    )
    expect(added.current.details?.conversions.map((item) => item.unitCode)).toEqual(['m', 'cm'])
    const again = reducer(
      added,
      enableConversion.fulfilled(cm, 'r2', { id: MATERIAL_ID, unitCode: 'cm' }),
    )
    expect(again.current.details?.conversions).toHaveLength(2)
    const removed = reducer(
      again,
      removeConversion.fulfilled(undefined, 'r3', { id: MATERIAL_ID, unitCode: 'cm' }),
    )
    expect(removed.current.details?.conversions.map((item) => item.unitCode)).toEqual(['m'])
  })

  it('criação guarda o aviso; "mostrado" o limpa', () => {
    const created = materialDetails()
    const state = reducer(
      initialMaterialsState,
      createMaterial.fulfilled(created, 'r', { name: 'x', categoryId: 'c', baseUnit: 'm' }),
    )
    expect(state.notice).toEqual({ materialId: MATERIAL_ID, kind: 'created' })
    expect(reducer(state, materialNoticeShown()).notice).toBeNull()
  })
})
