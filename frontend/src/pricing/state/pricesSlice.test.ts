import type { UnknownAction } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'
import { loadVariantPage } from '../../catalog/application/variantThunks'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadVariantPrice, setVariantPrice } from '../application/priceThunks'
import { variantPrice } from '../application/testing/fakePriceGateway'
import { initialPricesState, pricesSlice, type PricesState } from './pricesSlice'

const reducer = pricesSlice.reducer
const reduce = (actions: UnknownAction[], state: PricesState = initialPricesState) =>
  actions.reduce(reducer, state)

const pending = (requestId: string, variantId = 'v1') =>
  loadVariantPrice.pending(requestId, { variantId })
const fulfilled = (requestId: string, payload = variantPrice({ variantId: 'v1' }), id = 'v1') =>
  loadVariantPrice.fulfilled(payload, requestId, { variantId: id })
const rejected = (requestId: string, discarded = false, variantId = 'v1') =>
  loadVariantPrice.rejected(null, requestId, { variantId }, { kind: 'network' }, { discarded })

describe('prices', () => {
  it('começa vazio', () => {
    expect(reducer(undefined, { type: '@@init' })).toEqual({ entries: {} })
  })

  it('pending marca a variante como carregando com o requestId', () => {
    expect(reduce([pending('r1')]).entries).toEqual({ v1: { status: 'loading', requestId: 'r1' } })
  })

  it('fulfilled com preço grava priced com o texto recebido', () => {
    const state = reduce([pending('r1'), fulfilled('r1', variantPrice({ amount: '1234.5' }))])
    expect(state.entries.v1).toEqual({ status: 'priced', amount: '1234.5', requestId: 'r1' })
  })

  it('fulfilled com null grava missing', () => {
    const state = reduce([pending('r1'), fulfilled('r1', null as never)])
    expect(state.entries.v1).toEqual({ status: 'missing', requestId: 'r1' })
  })

  it('rejected grava failed com o erro', () => {
    const state = reduce([pending('r1'), rejected('r1')])
    expect(state.entries.v1).toEqual({
      status: 'failed',
      error: { kind: 'network' },
      requestId: 'r1',
    })
  })

  it('ignora resposta com requestId obsoleto', () => {
    const state = reduce([pending('r1'), pending('r2'), fulfilled('r1'), rejected('r1')])
    expect(state.entries.v1).toEqual({ status: 'loading', requestId: 'r2' })
  })

  it('ignora rejeição descartada', () => {
    expect(reduce([pending('r1'), rejected('r1', true)]).entries.v1.status).toBe('loading')
  })

  it('ignora resposta de variante que não foi pedida', () => {
    expect(reduce([fulfilled('r1')]).entries).toEqual({})
  })

  it('variantes são independentes', () => {
    const state = reduce([
      pending('r1', 'v1'),
      pending('r2', 'v2'),
      fulfilled('r1'),
      rejected('r2', false, 'v2'),
    ])
    expect(state.entries.v1.status).toBe('priced')
    expect(state.entries.v2.status).toBe('failed')
  })

  it('setVariantPrice.fulfilled grava priced com o valor enviado', () => {
    const state = reduce([
      pending('r1'),
      fulfilled('r1', null as never),
      setVariantPrice.fulfilled(undefined, 'r2', { variantId: 'v1', amount: '99.9' }),
    ])
    expect(state.entries.v1).toEqual({ status: 'priced', amount: '99.9', requestId: 'r2' })
  })

  it('consulta anterior ao envio não sobrescreve o valor enviado', () => {
    const state = reduce([
      pending('r1'),
      setVariantPrice.fulfilled(undefined, 'r2', { variantId: 'v1', amount: '99.9' }),
      fulfilled('r1', variantPrice({ amount: '1.00' })),
    ])
    expect(state.entries.v1).toMatchObject({ status: 'priced', amount: '99.9' })
  })

  it.each([
    ['loadVariantPage.pending', loadVariantPage.pending('p', { productId: 'p1', page: 1 })],
    ['tenantContextReset', tenantContextReset({ reason: 'switch' })],
    ['sessionEnded', sessionEnded({ reason: 'revoked' })],
  ])('%s limpa os preços', (_, action) => {
    const state = reduce([pending('r1'), fulfilled('r1'), action as UnknownAction])
    expect(state.entries).toEqual({})
  })
})
