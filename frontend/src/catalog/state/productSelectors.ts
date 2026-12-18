import { createSelector } from '@reduxjs/toolkit'
import { hasPermission } from '../../identity/domain/identity'
import { selectActiveMembership } from '../../identity/state/selectors'
import type { IdentityRootState } from '../../identity/state/types'
import { PRODUCTS_PATH, productsHref } from '../domain/productPagination'
import { CATALOG_READ, CATALOG_WRITE } from './categorySelectors'
import type { ProductsState } from './productsSlice'

/** Parte do estado raiz que a área de produtos conhece. */
export interface ProductsRootState extends IdentityRootState {
  products: ProductsState
}

export const selectProductList = (state: ProductsRootState) => state.products.list
export const selectCurrentProduct = (state: ProductsRootState) => state.products.current
export const selectProductCategories = (state: ProductsRootState) => state.products.categories
export const selectProductListRequired = (state: ProductsRootState) => state.products.listRequired

/** Aviso pendente do produto informado; o de outro produto não aparece. */
export const selectProductNotice = (state: ProductsRootState, productId: string) =>
  state.products.notice?.productId === productId ? state.products.notice : null

/** "Voltar aos produtos": página e filtro da última lista, quando conhecidos (FR-010a). */
export const selectProductsBackHref = (state: ProductsRootState) => {
  const { status, page, statusFilter } = state.products.list
  return status === 'idle' ? PRODUCTS_PATH : productsHref({ page, status: statusFilter })
}

/** Orienta a interface; a decisão final é do backend. */
export const selectCanReadProducts = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, CATALOG_READ) : false,
)

export const selectCanWriteProducts = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, CATALOG_WRITE) : false,
)
