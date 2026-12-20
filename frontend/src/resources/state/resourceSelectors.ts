import { createSelector } from '@reduxjs/toolkit'
import { selectActiveMembership } from '../../identity/state/selectors'
import type { IdentityRootState } from '../../identity/state/types'
import {
  canManageEmployees,
  canManageRates,
  canManageResources,
  canReadEmployees,
  canReadRates,
  canReadResources,
} from '../domain/resourcePermissions'
import { referenceOptions } from '../domain/resourceDraft'
import {
  MACHINES_PATH,
  machinesHref,
  WORK_CENTERS_PATH,
  workCentersHref,
} from '../domain/resourcesPagination'
import type { EmployeesState } from './employeesSlice'
import type { JobFunctionsState } from './jobFunctionsSlice'
import type { MachinesState } from './machinesSlice'
import type { ResourceRatesState } from './resourceRatesSlice'
import type { WorkCentersState } from './workCentersSlice'

/** Parte do estado raiz que a área de recursos conhece (cresce a cada história). */
export interface ResourcesRootState extends IdentityRootState {
  workCenters: WorkCentersState
  machines: MachinesState
  jobFunctions: JobFunctionsState
  employees: EmployeesState
  resourceRates: ResourceRatesState
}

const permission = (
  check: (membership: NonNullable<ReturnType<typeof selectActiveMembership>>) => boolean,
) =>
  createSelector([selectActiveMembership], (membership) => (membership ? check(membership) : false))

/** Orientam a interface; a decisão final é do backend. */
export const selectCanReadResources = permission(canReadResources)
export const selectCanManageResources = permission(canManageResources)
export const selectCanReadEmployees = permission(canReadEmployees)
export const selectCanManageEmployees = permission(canManageEmployees)
export const selectCanReadRates = permission(canReadRates)
export const selectCanManageRates = permission(canManageRates)

export const selectWorkCenterList = (state: ResourcesRootState) => state.workCenters.list
export const selectCurrentWorkCenter = (state: ResourcesRootState) => state.workCenters.current
export const selectWorkCenterListRequired = (state: ResourcesRootState) =>
  state.workCenters.listRequired

/** Aviso pendente do centro informado; o de outro centro não aparece. */
export const selectWorkCenterNotice = (state: ResourcesRootState, workCenterId: string) =>
  state.workCenters.notice?.workCenterId === workCenterId ? state.workCenters.notice : null

/** "Voltar aos centros de trabalho": página e filtro da última lista, quando conhecidos. */
export const selectWorkCentersBackHref = (state: ResourcesRootState) => {
  const { load, page, status } = state.workCenters.list
  return load === 'idle' ? WORK_CENTERS_PATH : workCentersHref({ page, status })
}

export const selectWorkCenterIndex = (state: ResourcesRootState) => state.workCenters.index

const selectWorkCenterIndexItems = (state: ResourcesRootState) => state.workCenters.index.items
const selectCurrentId = (_state: ResourcesRootState, currentId: string | null) => currentId

/** Centros ativos mais o atual (mesmo inativo, marcado), ordenados por código. */
export const selectWorkCenterIndexOptions = createSelector(
  [selectWorkCenterIndexItems, selectCurrentId],
  (items, currentId) => referenceOptions(items, currentId, (item) => item.code),
)

export const selectMachineList = (state: ResourcesRootState) => state.machines.list
export const selectCurrentMachine = (state: ResourcesRootState) => state.machines.current
export const selectMachineListRequired = (state: ResourcesRootState) => state.machines.listRequired

export const selectMachineNotice = (state: ResourcesRootState, machineId: string) =>
  state.machines.notice?.machineId === machineId ? state.machines.notice : null

/** "Voltar às máquinas": página e filtros da última lista, quando conhecidos. */
export const selectMachinesBackHref = (state: ResourcesRootState) => {
  const { load, page, status, workCenterId } = state.machines.list
  return load === 'idle' ? MACHINES_PATH : machinesHref({ page, status, workCenterId })
}

export const selectJobFunctionList = (state: ResourcesRootState) => state.jobFunctions.list
export const selectJobFunctionIndex = (state: ResourcesRootState) => state.jobFunctions.index

const selectJobFunctionIndexItems = (state: ResourcesRootState) => state.jobFunctions.index.items

/** Funções ativas mais a atual (mesmo inativa, marcada), ordenadas por nome. */
export const selectJobFunctionIndexOptions = createSelector(
  [selectJobFunctionIndexItems, selectCurrentId],
  (items, currentId) => referenceOptions(items, currentId, (item) => item.name),
)

export const selectEmployeeList = (state: ResourcesRootState) => state.employees.list
