import type { UnknownAction } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  createProduct,
  loadProduct,
  loadProductCategories,
  loadProductPage,
} from '../application/productThunks'
import { category } from '../application/testing/fakeCategoryGateway'
import { product } from '../application/testing/fakeProductGateway'
import type { CatalogError } from '../domain/category'
import type { ProductStatus } from '../domain/product'
import {
  initialProductsState,
  productFirstPageApplied,
  productListApplied,
  productNoticeShown,
  productsSlice,
  type ProductsState,
} from './productsSlice'

const reducer = productsSlice.reducer
const reduce = (actions: UnknownAction[], state: ProductsState = initialProductsState) =>
  actions.reduce(reducer, state)

const listArg = (page: number, status: ProductStatus | null = null) => ({ page, status })
const listPending = (requestId: string, page = 1, status: ProductStatus | null = null) =>
  loadProductPage.pending(requestId, listArg(page, status))
const listFulfilled = (requestId: string, items = [product({ id: 'a' })], page = 1) =>
  loadProductPage.fulfilled(items, requestId, listArg(page))
const listRejected = (
  requestId: string,
  discarded = false,
  error: CatalogError = { kind: 'unavailable' },
) => loadProductPage.rejected(null, requestId, listArg(1), error, { discarded })

const productPending = (requestId: string, productId = 'p1') =>
  loadProduct.pending(requestId, { productId })
const productFulfilled = (requestId: string, value = product({ id: 'p1' })) =>
  loadProduct.fulfilled(value, requestId, { productId: value.id })
const productRejected = (
  requestId: string,
  error: CatalogError,
  productId = 'p1',
  discarded = false,
) => loadProduct.rejected(null, requestId, { productId }, error, { discarded })

const categoriesPending = (requestId: string, productId = 'p1') =>
  loadProductCategories.pending(requestId, { productId })
const categoriesFulfilled = (requestId: string, items = [category('c1')], productId = 'p1') =>
  loadProductCategories.fulfilled(items, requestId, { productId })
const categoriesRejected = (requestId: string, discarded = false, productId = 'p1') =>
  loadProductCategories.rejected(
    null,
    requestId,
    { productId },
    { kind: 'unavailable' },
    { discarded },
  )

const created = (id: string) =>
  createProduct.fulfilled({ id }, 'r', {
    name: 'X',
    slug: null,
    description: null,
    price: null,
    requiresHeight: true,
    package: null,
  })

describe('estado inicial', () => {
  it('começa vazio', () => {
    expect(reducer(undefined, { type: '@@init' })).toEqual({
      list: {
        status: 'idle',
        page: 1,
        statusFilter: null,
        items: [],
        error: null,
        requestId: null,
        firstPageRequired: false,
      },
      current: { productId: null, status: 'idle', product: null, error: null, requestId: null },
      categories: { productId: null, status: 'idle', items: [], error: null, requestId: null },
      listRequired: false,
      notice: null,
    })
  })
})

describe('lista', () => {
  it('pending guarda página, filtro e pedido, mantendo os itens anteriores', () => {
    const loaded = reduce([listPending('r1'), listFulfilled('r1')])
    const state = reducer(loaded, listPending('r2', 3, 'archived'))
    expect(state.list).toMatchObject({
      status: 'loading',
      page: 3,
      statusFilter: 'archived',
      requestId: 'r2',
    })
    expect(state.list.items).toEqual([product({ id: 'a' })])
  })

  it('fulfilled do pedido atual grava os itens', () => {
    const state = reduce([listPending('r1'), listFulfilled('r1', [product({ id: 'x' })])])
    expect(state.list).toMatchObject({ status: 'ready', error: null })
    expect(state.list.items).toEqual([product({ id: 'x' })])
  })

  it('ignora resposta de pedido antigo', () => {
    const state = reduce([
      listPending('r1'),
      listPending('r2', 2),
      listFulfilled('r1', [product({ id: 'velho' })]),
      listRejected('r1'),
    ])
    expect(state.list).toMatchObject({ status: 'loading', page: 2, requestId: 'r2', items: [] })
  })

  it('rejected do pedido atual grava o erro e mantém os itens', () => {
    const state = reduce([
      listPending('r1'),
      listFulfilled('r1'),
      listPending('r2'),
      listRejected('r2'),
    ])
    expect(state.list).toMatchObject({ status: 'failed', error: { kind: 'unavailable' } })
    expect(state.list.items).toEqual([product({ id: 'a' })])
  })

  it('rejected descartado é ignorado', () => {
    const state = reduce([listPending('r1'), listRejected('r1', true)])
    expect(state.list).toMatchObject({ status: 'loading', error: null })
  })
})

describe('produto aberto', () => {
  it('pending guarda o produto pedido', () => {
    const state = reducer(initialProductsState, productPending('r1', 'p1'))
    expect(state.current).toMatchObject({ productId: 'p1', status: 'loading', requestId: 'r1' })
  })

  it('fulfilled grava o produto', () => {
    const state = reduce([productPending('r1'), productFulfilled('r1')])
    expect(state.current).toMatchObject({ status: 'ready', product: product({ id: 'p1' }) })
  })

  it('recarga do mesmo produto mantém o produto exibido', () => {
    const state = reduce([productPending('r1'), productFulfilled('r1'), productPending('r2')])
    expect(state.current).toMatchObject({ status: 'loading', product: product({ id: 'p1' }) })
  })

  it('outro produto limpa o produto e as categorias', () => {
    const state = reduce([
      productPending('r1'),
      productFulfilled('r1'),
      categoriesPending('c1'),
      categoriesFulfilled('c1'),
      productPending('r2', 'p2'),
    ])
    expect(state.current).toMatchObject({ productId: 'p2', product: null, error: null })
    expect(state.categories).toEqual(initialProductsState.categories)
  })

  it('não limpa categorias já pedidas para o novo produto', () => {
    const state = reduce([
      productPending('r1'),
      productFulfilled('r1'),
      categoriesPending('c2', 'p2'),
      productPending('r2', 'p2'),
      categoriesFulfilled('c2', [category('nova')], 'p2'),
    ])
    expect(state.categories).toMatchObject({ productId: 'p2', status: 'ready' })
    expect(state.categories.items).toEqual([category('nova')])
  })

  it('not_found apaga o produto', () => {
    const state = reduce([
      productPending('r1'),
      productFulfilled('r1'),
      productPending('r2'),
      productRejected('r2', { kind: 'not_found' }),
    ])
    expect(state.current).toMatchObject({
      status: 'failed',
      product: null,
      error: { kind: 'not_found' },
    })
  })

  it('outras falhas mantêm o produto exibido', () => {
    const state = reduce([
      productPending('r1'),
      productFulfilled('r1'),
      productPending('r2'),
      productRejected('r2', { kind: 'network' }),
    ])
    expect(state.current).toMatchObject({ status: 'failed', product: product({ id: 'p1' }) })
  })

  it('ignora resposta antiga e rejeição descartada', () => {
    const state = reduce([
      productPending('r1'),
      productPending('r2'),
      productFulfilled('r1'),
      productRejected('r2', { kind: 'unexpected' }, 'p1', true),
    ])
    expect(state.current).toMatchObject({ status: 'loading', product: null, requestId: 'r2' })
  })
})

describe('categorias do produto', () => {
  it('carrega a lista completa', () => {
    const state = reduce([categoriesPending('r1'), categoriesFulfilled('r1')])
    expect(state.categories).toMatchObject({ productId: 'p1', status: 'ready', error: null })
    expect(state.categories.items).toEqual([category('c1')])
  })

  it('falha mantém os itens do mesmo produto', () => {
    const state = reduce([
      categoriesPending('r1'),
      categoriesFulfilled('r1'),
      categoriesPending('r2'),
      categoriesRejected('r2'),
    ])
    expect(state.categories).toMatchObject({ status: 'failed', error: { kind: 'unavailable' } })
    expect(state.categories.items).toEqual([category('c1')])
  })

  it('pedido para outro produto limpa os itens', () => {
    const state = reduce([
      categoriesPending('r1'),
      categoriesFulfilled('r1'),
      categoriesPending('r2', 'p2'),
    ])
    expect(state.categories).toMatchObject({ productId: 'p2', status: 'loading', items: [] })
  })

  it('ignora resposta antiga e rejeição descartada', () => {
    const state = reduce([
      categoriesPending('r1'),
      categoriesPending('r2'),
      categoriesFulfilled('r1'),
      categoriesRejected('r2', true),
    ])
    expect(state.categories).toMatchObject({ status: 'loading', items: [] })
  })
})

describe('aviso de criação', () => {
  it('createProduct.fulfilled grava o aviso; productNoticeShown o limpa', () => {
    const state = reducer(initialProductsState, created('novo'))
    expect(state.notice).toEqual({ productId: 'novo', kind: 'created' })
    expect(reducer(state, productNoticeShown()).notice).toBeNull()
  })
})

describe('troca de loja e fim de sessão', () => {
  const loaded = reduce([
    listPending('r1'),
    listFulfilled('r1'),
    productPending('r2'),
    productFulfilled('r2'),
    categoriesPending('r3'),
    categoriesFulfilled('r3'),
    created('novo'),
  ])

  it('troca de loja volta ao inicial exigindo a página 1 e a volta à lista', () => {
    expect(reducer(loaded, tenantContextReset({ reason: 'switch' }))).toEqual({
      ...initialProductsState,
      list: { ...initialProductsState.list, firstPageRequired: true },
      listRequired: true,
    })
  })

  it('loja perdida e fim de sessão voltam ao inicial', () => {
    expect(reducer(loaded, tenantContextReset({ reason: 'lost' }))).toEqual(initialProductsState)
    expect(reducer(loaded, sessionEnded({ reason: 'logout' }))).toEqual(initialProductsState)
  })

  it('as marcas são limpas pelas ações da tela', () => {
    const switched = reducer(loaded, tenantContextReset({ reason: 'switch' }))
    expect(reducer(switched, productFirstPageApplied()).list.firstPageRequired).toBe(false)
    expect(reducer(switched, productListApplied()).listRequired).toBe(false)
  })
})
