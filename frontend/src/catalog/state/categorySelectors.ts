import { createSelector } from '@reduxjs/toolkit'
import { hasPermission } from '../../identity/domain/identity'
import { selectActiveMembership } from '../../identity/state/selectors'
import type { IdentityRootState } from '../../identity/state/types'
import type { Category } from '../domain/category'
import { parentLabel, type ParentLabel } from '../domain/categoryHierarchy'
import type { CategoriesState } from './categoriesSlice'

/** Parte do estado raiz que o catálogo conhece. */
export interface CatalogRootState extends IdentityRootState {
  categories: CategoriesState
}

export const CATALOG_READ = 'catalog.products.read'
export const CATALOG_WRITE = 'catalog.products.write'

export const selectCategoryPage = (state: CatalogRootState) => state.categories.page
export const selectCategoryIndex = (state: CatalogRootState) => state.categories.index

/** Orienta a interface; a decisão final é do backend. */
export const selectCanReadCategories = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, CATALOG_READ) : false,
)

export const selectCanWriteCategories = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, CATALOG_WRITE) : false,
)

const selectIndexById = createSelector(
  [(state: CatalogRootState) => state.categories.index.items],
  (items) => new Map<string, Category>(items.map((item) => [item.id, item])),
)

/** Rótulo da categoria pai de cada item da página, resolvido pelo índice completo. */
export const selectCategoryParentLabels = createSelector(
  [(state: CatalogRootState) => state.categories.page.items, selectIndexById],
  (items, index) => {
    const labels: Record<string, ParentLabel> = {}
    for (const item of items) labels[item.id] = parentLabel(index, item.parentId)
    return labels
  },
)
