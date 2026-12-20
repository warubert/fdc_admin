import { createSelector } from '@reduxjs/toolkit'
import { selectActiveMembership } from '../../identity/state/selectors'
import type { IdentityRootState } from '../../identity/state/types'
import { referenceOptions } from '../../resources/domain/resourceDraft'
import { canManageSpecifications, canReadSpecifications } from '../domain/engineeringPermissions'
import type { ReferenceDisplay } from '../domain/specificationFormat'
import type { SpecificationReferencesState } from './specificationReferencesSlice'
import type { SpecificationsState } from './specificationsSlice'

/** Parte do estado raiz que a área de engenharia conhece. */
export interface EngineeringRootState extends IdentityRootState {
  specifications: SpecificationsState
  specificationReferences: SpecificationReferencesState
}

const permission = (
  check: (membership: NonNullable<ReturnType<typeof selectActiveMembership>>) => boolean,
) =>
  createSelector([selectActiveMembership], (membership) => (membership ? check(membership) : false))

/** Orientam a interface; a decisão final é do backend. */
export const selectCanReadSpecifications = permission(canReadSpecifications)
export const selectCanManageSpecifications = permission(canManageSpecifications)

export const selectVersionList = (state: EngineeringRootState) => state.specifications.list
export const selectCurrentVersion = (state: EngineeringRootState) => state.specifications.current
export const selectOpenVersion = (state: EngineeringRootState) => state.specifications.version
export const selectSpecificationNotice = (state: EngineeringRootState) =>
  state.specifications.notice
export const selectIsWriting = (state: EngineeringRootState) => state.specifications.writing

/** Há rascunho na página de versões carregada (o servidor decide em definitivo). */
export const selectHasOpenDraft = (state: EngineeringRootState) =>
  state.specifications.list.items.some((item) => item.status === 'draft')

const selectIndexes = (state: EngineeringRootState) => state.specificationReferences
const selectMaterialItems = (state: EngineeringRootState) =>
  state.specificationReferences.materials.items
const selectWorkCenterItems = (state: EngineeringRootState) =>
  state.specificationReferences.workCenters.items
const selectMachineItems = (state: EngineeringRootState) =>
  state.specificationReferences.machines.items

const asMap = <T extends { id: string; status: 'active' | 'inactive' }>(
  items: readonly T[],
  text: (item: T) => string,
) =>
  new Map<string, ReferenceDisplay>(
    items.map((item) => [item.id, { text: text(item), active: item.status === 'active' }]),
  )

/** Mapas id → referência para exibição ("CÓD — Nome" em centros e máquinas; nome em materiais). */
export const selectReferenceLookup = createSelector([selectIndexes], (indexes) => ({
  materials: asMap(indexes.materials.items, (item) => item.name),
  workCenters: asMap(indexes.workCenters.items, (item) => `${item.code} — ${item.name}`),
  machines: asMap(indexes.machines.items, (item) => `${item.code} — ${item.name}`),
}))

const selectCurrentId = (_state: EngineeringRootState, currentId: string | null) => currentId

/** Materiais ativos mais o atual (mesmo inativo), por nome. */
export const selectMaterialOptions = createSelector(
  [selectMaterialItems, selectCurrentId],
  (items, currentId) => referenceOptions(items, currentId, (item) => item.name),
)

/** Centros ativos mais o atual (mesmo inativo), por código. */
export const selectWorkCenterOptions = createSelector(
  [selectWorkCenterItems, selectCurrentId],
  (items, currentId) => referenceOptions(items, currentId, (item) => item.code),
)

const selectMachineCenterId = (_state: EngineeringRootState, workCenterId: string | null) =>
  workCenterId
const selectCurrentMachineId = (
  _state: EngineeringRootState,
  _workCenterId: string | null,
  currentMachineId: string | null,
) => currentMachineId

/** Máquinas ativas do centro mais a atual (mesmo inativa), por código. Sem centro: nenhuma. */
export const selectMachineOptions = createSelector(
  [selectMachineItems, selectMachineCenterId, selectCurrentMachineId],
  (machines, workCenterId, currentMachineId) => {
    if (!workCenterId) return []
    const items = machines.filter(
      (item) => item.workCenterId === workCenterId || item.id === currentMachineId,
    )
    return referenceOptions(items, currentMachineId, (item) => item.code)
  },
)
