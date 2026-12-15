import type { UnknownAction } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadCategoryIndex, loadCategoryPage } from '../application/categoryThunks'
import { category } from '../application/testing/fakeCategoryGateway'
import { categoriesSlice, firstPageApplied, initialCategoriesState } from './categoriesSlice'
import type { CategoriesState } from './categoriesSlice'

const reducer = categoriesSlice.reducer
const reduce = (actions: UnknownAction[], state: CategoriesState = initialCategoriesState) =>
  actions.reduce(reducer, state)

const pagePending = (requestId: string, page: number) =>
  loadCategoryPage.pending(requestId, { page })
const pageFulfilled = (requestId: string, page: number, items = [category('a')]) =>
  loadCategoryPage.fulfilled(items, requestId, { page })
const pageRejected = (requestId: string, page: number, discarded = false) =>
  loadCategoryPage.rejected(null, requestId, { page }, { kind: 'unavailable' }, { discarded })

const indexPending = (requestId: string) => loadCategoryIndex.pending(requestId)
const indexFulfilled = (requestId: string, items = [category('a')], truncated = false) =>
  loadCategoryIndex.fulfilled({ items, truncated }, requestId)
const indexRejected = (requestId: string, discarded = false) =>
  loadCategoryIndex.rejected(null, requestId, undefined, { kind: 'network' }, { discarded })

describe('estado inicial', () => {
  it('começa vazio', () => {
    expect(reducer(undefined, { type: '@@init' })).toEqual({
      page: {
        status: 'idle',
        number: 1,
        items: [],
        error: null,
        requestId: null,
        firstPageRequired: false,
      },
      index: { status: 'idle', items: [], truncated: false, error: null, requestId: null },
    })
  })
})

describe('página', () => {
  it('pending guarda número e pedido, mantendo os itens anteriores', () => {
    const loaded = reduce([pagePending('r1', 1), pageFulfilled('r1', 1)])
    const state = reducer(loaded, pagePending('r2', 2))
    expect(state.page).toMatchObject({ status: 'loading', number: 2, requestId: 'r2' })
    expect(state.page.items).toEqual([category('a')])
  })

  it('fulfilled do pedido atual grava os itens', () => {
    const state = reduce([pagePending('r1', 3), pageFulfilled('r1', 3, [category('x')])])
    expect(state.page).toMatchObject({ status: 'ready', number: 3, error: null })
    expect(state.page.items).toEqual([category('x')])
  })

  it('ignora resposta de pedido antigo', () => {
    const state = reduce([
      pagePending('r1', 1),
      pagePending('r2', 2),
      pageFulfilled('r1', 1, [category('velho')]),
      pageRejected('r1', 1),
    ])
    expect(state.page).toMatchObject({ status: 'loading', number: 2, requestId: 'r2' })
    expect(state.page.items).toEqual([])
  })

  it('rejected do pedido atual guarda o erro', () => {
    const state = reduce([pagePending('r1', 1), pageRejected('r1', 1)])
    expect(state.page).toMatchObject({ status: 'failed', error: { kind: 'unavailable' } })
  })

  it('rejected descartado não altera o estado', () => {
    const before = reduce([pagePending('r1', 1)])
    expect(reducer(before, pageRejected('r1', 1, true))).toEqual(before)
  })
})

describe('índice', () => {
  it('pending mantém os itens anteriores e fulfilled substitui', () => {
    const loaded = reduce([indexPending('i1'), indexFulfilled('i1', [category('a')])])
    const loading = reducer(loaded, indexPending('i2'))
    expect(loading.index).toMatchObject({ status: 'loading', requestId: 'i2' })
    expect(loading.index.items).toEqual([category('a')])
    const done = reducer(loading, indexFulfilled('i2', [category('b')], true))
    expect(done.index).toMatchObject({ status: 'ready', truncated: true, error: null })
    expect(done.index.items).toEqual([category('b')])
  })

  it('ignora resposta de pedido antigo', () => {
    const state = reduce([
      indexPending('i1'),
      indexPending('i2'),
      indexFulfilled('i1', [category('velho')]),
    ])
    expect(state.index).toMatchObject({ status: 'loading', requestId: 'i2', items: [] })
  })

  it('falha guarda o erro e mantém os itens anteriores', () => {
    const loaded = reduce([indexPending('i1'), indexFulfilled('i1', [category('a')])])
    const state = reduce([indexPending('i2'), indexRejected('i2')], loaded)
    expect(state.index).toMatchObject({ status: 'failed', error: { kind: 'network' } })
    expect(state.index.items).toEqual([category('a')])
  })

  it('rejected descartado não altera o estado', () => {
    const before = reduce([indexPending('i1')])
    expect(reducer(before, indexRejected('i1', true))).toEqual(before)
  })
})

describe('troca de loja e fim da sessão', () => {
  const loaded = reduce([
    pagePending('r1', 3),
    pageFulfilled('r1', 3),
    indexPending('i1'),
    indexFulfilled('i1'),
  ])

  it('troca de loja volta ao estado inicial e pede a primeira página', () => {
    expect(reducer(loaded, tenantContextReset({ reason: 'switch' }))).toEqual({
      ...initialCategoriesState,
      page: { ...initialCategoriesState.page, firstPageRequired: true },
    })
  })

  it('perda da loja e fim da sessão voltam ao estado inicial', () => {
    expect(reducer(loaded, tenantContextReset({ reason: 'lost' }))).toEqual(initialCategoriesState)
    expect(reducer(loaded, sessionEnded({ reason: 'logout' }))).toEqual(initialCategoriesState)
  })

  it('firstPageApplied limpa a marca', () => {
    const switched = reducer(loaded, tenantContextReset({ reason: 'switch' }))
    expect(reducer(switched, firstPageApplied()).page.firstPageRequired).toBe(false)
  })
})
