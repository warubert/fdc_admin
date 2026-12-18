import type { UnknownAction } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { variant } from '../application/testing/fakeVariantGateway'
import { loadVariantPage, locateVariant } from '../application/variantThunks'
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
      located: { status: 'idle' },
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

describe('variants.located', () => {
  const args = { productId: 'p1', variantId: 'v1' }
  const locating = (requestId: string) => locateVariant.pending(requestId, args)
  const found = (requestId: string) =>
    locateVariant.fulfilled(variant({ id: 'v1' }), requestId, args)
  const failed = (requestId: string, discarded = false) =>
    locateVariant.rejected(null, requestId, args, { kind: 'not_found' }, { discarded })

  it('pending marca carregando com o requestId', () => {
    expect(reduce([locating('r1')]).located).toEqual({
      status: 'loading',
      productId: 'p1',
      variantId: 'v1',
      requestId: 'r1',
    })
  })

  it('fulfilled grava a variante achada', () => {
    expect(reduce([locating('r1'), found('r1')]).located).toEqual({
      status: 'found',
      productId: 'p1',
      variant: variant({ id: 'v1' }),
    })
  })

  it('rejected grava a falha com o erro', () => {
    expect(reduce([locating('r1'), failed('r1')]).located).toEqual({
      status: 'failed',
      productId: 'p1',
      variantId: 'v1',
      error: { kind: 'not_found' },
    })
  })

  it('ignora requestId obsoleto e rejeição descartada', () => {
    const stale = reduce([locating('r1'), locating('r2'), found('r1'), failed('r1')])
    expect(stale.located).toMatchObject({ status: 'loading', requestId: 'r2' })
    expect(reduce([locating('r1'), failed('r1', true)]).located.status).toBe('loading')
  })

  it('não altera a página de variantes', () => {
    const state = reduce([pending('p1'), fulfilled('p1'), locating('r1'), found('r1')])
    expect(state.items).toEqual([variant()])
    expect(state.status).toBe('ready')
  })

  it.each([
    ['tenantContextReset', tenantContextReset({ reason: 'switch' })],
    ['sessionEnded', sessionEnded({ reason: 'revoked' })],
  ])('%s limpa a variante localizada', (_, action) => {
    expect(reduce([locating('r1'), found('r1'), action as UnknownAction]).located).toEqual({
      status: 'idle',
    })
  })
})
