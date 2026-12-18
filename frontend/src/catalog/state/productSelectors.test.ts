import { describe, expect, it } from 'vitest'
import { buildIdentity, membership } from '../../identity/application/testing/fakeIdentityGateway'
import type { Identity } from '../../identity/domain/types'
import { identitySlice } from '../../identity/state/identitySlice'
import { sessionSlice } from '../../identity/state/sessionSlice'
import { initialProductsState, type ProductsState } from './productsSlice'
import {
  selectCanReadProducts,
  selectCanWriteProducts,
  selectCurrentProduct,
  selectProductCategories,
  selectProductList,
  selectProductListRequired,
  selectProductNotice,
  selectProductsBackHref,
  type ProductsRootState,
} from './productSelectors'

function state(
  identity: Identity | null,
  products: Partial<ProductsState> = {},
): ProductsRootState {
  return {
    session: sessionSlice.getInitialState(),
    identity: { ...identitySlice.getInitialState(), status: 'ready', identity },
    products: { ...initialProductsState, ...products },
  }
}

const withPermissions = (permissions: string[], activeTenantId: string | null = 'tenant-a') =>
  buildIdentity({ activeTenantId, memberships: [membership({ permissions })] })

const READ_WRITE = ['catalog.products.read', 'catalog.products.write']

describe('permissões', () => {
  it('leitura e escrita vêm da membership ativa', () => {
    const reader = state(withPermissions(['catalog.products.read']))
    expect(selectCanReadProducts(reader)).toBe(true)
    expect(selectCanWriteProducts(reader)).toBe(false)
    expect(selectCanWriteProducts(state(withPermissions(READ_WRITE)))).toBe(true)
    expect(selectCanReadProducts(state(withPermissions(['inventory.stock.read'])))).toBe(false)
  })

  it('sem loja ativa ou sem identidade, nada é permitido', () => {
    const noTenant = state(withPermissions(READ_WRITE, null))
    expect(selectCanReadProducts(noTenant)).toBe(false)
    expect(selectCanWriteProducts(noTenant)).toBe(false)
    expect(selectCanReadProducts(state(null))).toBe(false)
  })
})

describe('partes do estado', () => {
  it('expõem lista, produto aberto, categorias e marca de volta à lista', () => {
    const current = state(null, { listRequired: true })
    expect(selectProductList(current)).toBe(current.products.list)
    expect(selectCurrentProduct(current)).toBe(current.products.current)
    expect(selectProductCategories(current)).toBe(current.products.categories)
    expect(selectProductListRequired(current)).toBe(true)
  })
})

describe('selectProductNotice', () => {
  it('só devolve o aviso do produto informado', () => {
    const current = state(null, { notice: { productId: 'p1', kind: 'created' } })
    expect(selectProductNotice(current, 'p1')).toEqual({ productId: 'p1', kind: 'created' })
    expect(selectProductNotice(current, 'p2')).toBeNull()
    expect(selectProductNotice(state(null), 'p1')).toBeNull()
  })
})

describe('selectProductsBackHref', () => {
  it('sem lista carregada volta a /produtos', () => {
    expect(selectProductsBackHref(state(null))).toBe('/produtos')
  })

  it('usa página e filtro da última lista', () => {
    const current = state(null, {
      list: { ...initialProductsState.list, status: 'ready', page: 3, statusFilter: 'draft' },
    })
    expect(selectProductsBackHref(current)).toBe('/produtos?pagina=3&estado=rascunho')
  })
})
