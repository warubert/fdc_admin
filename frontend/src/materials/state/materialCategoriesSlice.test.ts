import type { UnknownAction } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  loadMaterialCategoryIndex,
  loadMaterialCategoryPage,
} from '../application/materialCategoryThunks'
import { materialCategory } from '../application/testing/fakeMaterialCategoryGateway'
import {
  initialMaterialCategoriesState,
  materialCategoriesFirstPageApplied,
  materialCategoriesSlice,
  type MaterialCategoriesState,
} from './materialCategoriesSlice'

const reducer = materialCategoriesSlice.reducer
const reduce = (
  actions: UnknownAction[],
  state: MaterialCategoriesState = initialMaterialCategoriesState,
) => actions.reduce(reducer, state)

const pagePending = (id: string, page: number) => loadMaterialCategoryPage.pending(id, { page })
const pageFulfilled = (id: string, page: number, items = [materialCategory('a')]) =>
  loadMaterialCategoryPage.fulfilled(items, id, { page })
const pageRejected = (id: string, page: number, discarded = false) =>
  loadMaterialCategoryPage.rejected(null, id, { page }, { kind: 'unavailable' }, { discarded })
const indexPending = (id: string) => loadMaterialCategoryIndex.pending(id)
const indexFulfilled = (id: string, items = [materialCategory('a')], truncated = false) =>
  loadMaterialCategoryIndex.fulfilled({ items, truncated }, id)
const indexRejected = (id: string, discarded = false) =>
  loadMaterialCategoryIndex.rejected(null, id, undefined, { kind: 'network' }, { discarded })

describe('estado inicial', () => {
  it('começa vazio', () => {
    expect(reducer(undefined, { type: '@@init' })).toEqual(initialMaterialCategoriesState)
    expect(initialMaterialCategoriesState.page.firstPageRequired).toBe(false)
  })
})

describe('página', () => {
  it('pending mantém os itens e guarda número e pedido', () => {
    const loaded = reduce([pagePending('r1', 1), pageFulfilled('r1', 1)])
    const state = reducer(loaded, pagePending('r2', 2))
    expect(state.page).toMatchObject({ status: 'loading', number: 2, requestId: 'r2' })
    expect(state.page.items).toEqual([materialCategory('a')])
  })

  it('ignora resposta de pedido antigo e descartada', () => {
    const state = reduce([
      pagePending('r1', 1),
      pagePending('r2', 2),
      pageFulfilled('r1', 1, [materialCategory('velho')]),
    ])
    expect(state.page.items).toEqual([])
    const failed = reduce([pagePending('r1', 1), pageRejected('r1', 1, true)])
    expect(failed.page.status).toBe('loading')
  })

  it('falha guarda o erro', () => {
    const state = reduce([pagePending('r1', 1), pageRejected('r1', 1)])
    expect(state.page).toMatchObject({ status: 'failed', error: { kind: 'unavailable' } })
  })
})

describe('índice', () => {
  it('guarda itens e truncamento; ignora pedido antigo e descartado', () => {
    const ready = reduce([indexPending('r1'), indexFulfilled('r1', [materialCategory('x')], true)])
    expect(ready.index).toMatchObject({ status: 'ready', truncated: true })
    expect(ready.index.items).toEqual([materialCategory('x')])
    expect(
      reduce([indexPending('r1'), indexPending('r2'), indexFulfilled('r1')]).index.items,
    ).toEqual([])
    expect(reduce([indexPending('r1'), indexRejected('r1', true)]).index.status).toBe('loading')
    expect(reduce([indexPending('r1'), indexRejected('r1')]).index.error).toEqual({
      kind: 'network',
    })
  })
})

describe('contexto', () => {
  const loaded = reduce([pagePending('r1', 3), pageFulfilled('r1', 3)])

  it('troca de loja limpa e exige a primeira página', () => {
    const state = reducer(loaded, tenantContextReset({ reason: 'switch' }))
    expect(state.page).toMatchObject({ items: [], status: 'idle', firstPageRequired: true })
    expect(reducer(state, materialCategoriesFirstPageApplied()).page.firstPageRequired).toBe(false)
  })

  it('perda de loja limpa sem exigir a primeira página', () => {
    expect(reducer(loaded, tenantContextReset({ reason: 'lost' })).page.firstPageRequired).toBe(
      false,
    )
  })

  it('fim da sessão limpa tudo', () => {
    expect(reducer(loaded, sessionEnded({ reason: 'logout' }))).toEqual(
      initialMaterialCategoriesState,
    )
  })
})
