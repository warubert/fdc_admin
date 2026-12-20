import type {
  ResourceStatus,
  ResourceStatusFilter,
  WorkCenter,
  WorkCenterInput,
} from '../domain/resource'
import { RESOURCE_PAGE_SIZE, resourcePageOffset } from '../domain/resourcesPagination'
import { loadIndexPages, type ResourceIndex } from './indexPages'
import { createWorkCenterThunk } from './resourcesThunk'

/** Página `page` da lista, filtrada pelo estado (ou todos), na ordem do servidor. */
export const loadWorkCenterPage = createWorkCenterThunk<
  WorkCenter[],
  { page: number; status: ResourceStatusFilter }
>('resources/workCenters/loadPage', ({ page, status }, extra) =>
  extra.workCenterGateway.list(
    { limit: RESOURCE_PAGE_SIZE, offset: resourcePageOffset(page), status },
    extra.requestScope.signal(),
  ),
)

/** Todos os centros (qualquer estado) para formulário, filtro e indicação de inativo. */
export const loadWorkCenterIndex = createWorkCenterThunk<ResourceIndex<WorkCenter>>(
  'resources/workCenters/loadIndex',
  (_, extra) =>
    loadIndexPages((page) => extra.workCenterGateway.list(page, extra.requestScope.signal())),
)

export const loadWorkCenter = createWorkCenterThunk<WorkCenter, { id: string }>(
  'resources/workCenters/load',
  ({ id }, extra) => extra.workCenterGateway.get(id, extra.requestScope.signal()),
)

export const createWorkCenter = createWorkCenterThunk<WorkCenter, WorkCenterInput>(
  'resources/workCenters/create',
  (input, extra) => extra.workCenterGateway.create(input),
)

export const updateWorkCenter = createWorkCenterThunk<
  WorkCenter,
  { id: string; input: WorkCenterInput }
>('resources/workCenters/update', ({ id, input }, extra) =>
  extra.workCenterGateway.update(id, input),
)

export const setWorkCenterStatus = createWorkCenterThunk<
  WorkCenter,
  { id: string; status: ResourceStatus }
>('resources/workCenters/setStatus', ({ id, status }, extra) =>
  extra.workCenterGateway.setStatus(id, status),
)
