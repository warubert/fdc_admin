import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  loadPublication,
  loadPublishedProducts,
  publishProduct,
  unpublishProduct,
} from '../application/publicationThunks'
import {
  publication,
  publishedProduct,
  publishedPublication,
} from '../application/testing/fakeStorefrontGateway'
import { initialStorefrontState, storefrontSlice } from './storefrontSlice'

const reducer = storefrontSlice.reducer
const P = 'p1'
const Q = 'p2'
const data = publication({ productId: P })
const published = publishedPublication({ productId: P })

const loading = (productId = P, requestId = 'r1') =>
  reducer(initialStorefrontState, loadPublication.pending(requestId, { productId }))
const ready = () => reducer(loading(), loadPublication.fulfilled(data, 'r1', { productId: P }))

describe('publication', () => {
  it('pending grava o produto e o pedido; fulfilled grava o dado', () => {
    expect(loading().publication).toMatchObject({
      productId: P,
      requestId: 'r1',
      status: 'loading',
      data: null,
    })
    expect(ready().publication).toMatchObject({ status: 'ready', data, error: null })
  })

  it('outro produto descarta o dado anterior', () => {
    const state = reducer(ready(), loadPublication.pending('r2', { productId: Q }))
    expect(state.publication).toMatchObject({ productId: Q, data: null })
  })

  it('reler o mesmo produto mantém o dado exibido', () => {
    const state = reducer(ready(), loadPublication.pending('r2', { productId: P }))
    expect(state.publication).toMatchObject({ status: 'loading', data })
  })

  it('só o último pedido vale', () => {
    const second = reducer(loading(), loadPublication.pending('r2', { productId: P }))
    const state = reducer(second, loadPublication.fulfilled(data, 'r1', { productId: P }))
    expect(state.publication).toMatchObject({ status: 'loading', data: null })
  })

  it('rejected grava o erro e o descarte é ignorado', () => {
    const rejected = loadPublication.rejected(
      null,
      'r1',
      { productId: P },
      { kind: 'unavailable' },
      { discarded: false },
    )
    expect(reducer(loading(), rejected).publication).toMatchObject({
      status: 'failed',
      error: { kind: 'unavailable' },
    })
    const discarded = loadPublication.rejected(
      null,
      'r1',
      { productId: P },
      { kind: 'unexpected' },
      { discarded: true },
    )
    expect(reducer(loading(), discarded).publication.status).toBe('loading')
  })

  it.each([
    ['publish', publishProduct],
    ['unpublish', unpublishProduct],
  ] as const)('%s substitui o dado do mesmo produto e ignora outro', (_, thunk) => {
    const same = reducer(ready(), thunk.fulfilled(published, 'm1', { productId: P }))
    expect(same.publication).toMatchObject({ status: 'ready', data: published })
    const other = publishedPublication({ productId: Q })
    const ignored = reducer(ready(), thunk.fulfilled(other, 'm1', { productId: Q }))
    expect(ignored.publication.data).toEqual(data)
  })

  it('a leitura anterior à mutação não desfaz o estado devolvido', () => {
    const reading = reducer(ready(), loadPublication.pending('r2', { productId: P }))
    const mutated = reducer(reading, publishProduct.fulfilled(published, 'm1', { productId: P }))
    const late = reducer(mutated, loadPublication.fulfilled(data, 'r2', { productId: P }))
    expect(late.publication).toMatchObject({ status: 'ready', data: published })
  })
})

describe('published', () => {
  const items = [publishedProduct()]
  const pending = reducer(initialStorefrontState, loadPublishedProducts.pending('r1', { page: 2 }))

  it('guarda página, itens e total', () => {
    expect(pending.published).toMatchObject({ status: 'loading', page: 2 })
    const state = reducer(
      pending,
      loadPublishedProducts.fulfilled({ items, total: 26 }, 'r1', { page: 2 }),
    )
    expect(state.published).toMatchObject({ status: 'ready', page: 2, items, total: 26 })
  })

  it('mudar de página descarta os itens da anterior', () => {
    const state = reducer(
      reducer(pending, loadPublishedProducts.fulfilled({ items, total: 26 }, 'r1', { page: 2 })),
      loadPublishedProducts.pending('r2', { page: 1 }),
    )
    expect(state.published.items).toEqual([])
  })

  it('ignora resposta de pedido anterior e descarte; guarda o erro', () => {
    const late = loadPublishedProducts.fulfilled({ items, total: 1 }, 'r0', { page: 2 })
    expect(reducer(pending, late).published.items).toEqual([])
    const rejected = loadPublishedProducts.rejected(
      null,
      'r1',
      { page: 2 },
      { kind: 'forbidden' },
      { discarded: false },
    )
    expect(reducer(pending, rejected).published).toMatchObject({
      status: 'failed',
      error: { kind: 'forbidden' },
    })
  })
})

it('a troca de loja com a lista já aberta exige voltar à primeira página', () => {
  const open = reducer(initialStorefrontState, loadPublishedProducts.pending('r1', { page: 2 }))
  const switched = reducer(open, tenantContextReset({ reason: 'switch' }))
  expect(switched.published).toEqual({
    ...initialStorefrontState.published,
    firstPageRequired: true,
  })
  const again = reducer(switched, tenantContextReset({ reason: 'switch' }))
  expect(again.published.firstPageRequired).toBe(true)
  const loaded = reducer(again, loadPublishedProducts.pending('r2', { page: 1 }))
  expect(loaded.published.firstPageRequired).toBe(false)
})

it.each([
  ['troca de loja', tenantContextReset({ reason: 'switch' })],
  ['fim da sessão', sessionEnded({ reason: 'logout' })],
])('%s zera o slice', (_, action) => {
  expect(reducer(ready(), action)).toEqual(initialStorefrontState)
})
