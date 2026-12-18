import { createSelector } from '@reduxjs/toolkit'
import { hasPermission } from '../../identity/domain/identity'
import { selectActiveMembership } from '../../identity/state/selectors'
import type { IdentityRootState } from '../../identity/state/types'
import { compatibleUnits } from '../domain/conversion'
import { MATERIALS_PATH, materialsHref } from '../domain/materialsPagination'
import type { MaterialCategoriesState } from './materialCategoriesSlice'
import type { MaterialsState } from './materialsSlice'

/** Parte do estado raiz que a área de materiais conhece. */
export interface MaterialsRootState extends IdentityRootState {
  materialCategories: MaterialCategoriesState
  materials: MaterialsState
}

export const MATERIALS_READ = 'materials.read'
export const MATERIALS_MANAGE = 'materials.manage'

/** Orientam a interface; a decisão final é do backend. */
export const selectCanReadMaterials = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, MATERIALS_READ) : false,
)

export const selectCanManageMaterials = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, MATERIALS_MANAGE) : false,
)

export const selectMaterialCategoryPage = (state: MaterialsRootState) =>
  state.materialCategories.page
export const selectMaterialCategoryIndex = (state: MaterialsRootState) =>
  state.materialCategories.index
export const selectMaterialUnits = (state: MaterialsRootState) => state.materials.units
export const selectMaterialPage = (state: MaterialsRootState) => state.materials.page
export const selectCurrentMaterial = (state: MaterialsRootState) => state.materials.current
export const selectMaterialListRequired = (state: MaterialsRootState) =>
  state.materials.listRequired

/** Aviso pendente do material informado; o de outro material não aparece. */
export const selectMaterialNotice = (state: MaterialsRootState, materialId: string) =>
  state.materials.notice?.materialId === materialId ? state.materials.notice : null

/** "Voltar aos materiais": página e filtro da última lista, quando conhecidos. */
export const selectMaterialsBackHref = (state: MaterialsRootState) => {
  const { status, number, filter } = state.materials.page
  return status === 'idle' ? MATERIALS_PATH : materialsHref({ page: number, status: filter })
}

/** Unidades ainda não habilitadas e da mesma dimensão da unidade-base do material aberto. */
export const selectCompatibleUnits = createSelector(
  [
    (state: MaterialsRootState) => state.materials.units.items,
    (state: MaterialsRootState) => state.materials.current.details,
  ],
  (units, details) =>
    details ? compatibleUnits(units, details.material.baseUnit, details.conversions) : [],
)
