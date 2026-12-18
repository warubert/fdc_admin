import type { UnknownAction } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { variant } from '../application/testing/fakeVariantGateway'
import { loadVariantPage } from '../application/variantThunks'
import { initialVariantsState, variantsSlice, type VariantsState } from './variantsSlice'

const reducer = variantsSlice.reducer
const reduce = (actions: UnknownAction[], state: VariantsState = initialVariantsState) =>
  actions.reduce(reducer, state)

const pending = (requestId: string, page = 1, productId = 'p1') =>
  loadVariantPage.pending(requestId, { productId, page })
const fulfilled = (requestId: string, items = [variant()], page = 1, productId = 'p1') =>
  loadVariantPage.fulfilled(items, requestId, { productId, page })
const rejected = (requestId: string, discarded = false, page = 1) =>
  loadVariantPage.rejected(
    null,
    requestId,
    { productId: 'p1', page },
    { kind: 'network' },
    { discarded },
  )

describe('variants', () => {
  it('começa vazio', () => {
    expect(reducer(undefined, { type: '@@init' })).toEqual({
      productId: null,
      page: 1,
      status: 'idle',
      items: [],
      error: null,
      requestId: null,
    })
  })

  it('pending do mesmo produto mantém os itens até a resposta', () => {
    const state = reduce([pending('r1'), fulfilled('r1'), pending('r2', 2)])
    expect(state).toMatchObject({ productId: 'p1', status: 'loading', requestId: 'r2', page: 1 })
    expect(state.items).toEqual([variant()])
  })

  it('fulfilled grava os itens e a página carregada', () => {
    const state = reduce([pending('r1', 3), fulfilled('r1', [variant({ id: 'x' })], 3)])
    expect(state).toMatchObject({ status: 'ready', page: 3, error: null })
    expect(state.items).toEqual([variant({ id: 'x' })])
  })

  it('pending de outro produto limpa os itens', () => {
    const state = reduce([pending('r1'), fulfilled('r1'), pending('r2', 1, 'p2')])
    expect(state).toMatchObject({ productId: 'p2', items: [], page: 1 })
  })

  it('rejected grava o erro e mantém os itens', () => {
    const state = reduce([
      pending('r1'),
      fulfilled('r1'),
      pending('r2', 2),
      rejected('r2', false, 2),
    ])
    expect(state).toMatchObject({ status: 'failed', error: { kind: 'network' } })
    expect(state.items).toEqual([variant()])
  })

  it('ignora resposta antiga e rejeição descartada', () => {
    const state = reduce([pending('r1'), pending('r2'), fulfilled('r1'), rejected('r2', true)])
    expect(state).toMatchObject({ status: 'loading', items: [], requestId: 'r2' })
  })

  it.each([
    tenantContextReset({ reason: 'switch' }),
    tenantContextReset({ reason: 'lost' }),
    sessionEnded({ reason: 'expired' }),
  ])('volta ao inicial em %o', (action) => {
    expect(reducer(reduce([pending('r1'), fulfilled('r1')]), action)).toEqual(initialVariantsState)
  })
})
