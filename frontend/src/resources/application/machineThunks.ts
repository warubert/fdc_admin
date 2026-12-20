import type {
  Machine,
  MachineInput,
  ResourceStatus,
  ResourceStatusFilter,
} from '../domain/resource'
import { RESOURCE_PAGE_SIZE, resourcePageOffset } from '../domain/resourcesPagination'
import { createMachineThunk } from './resourcesThunk'

/** Página `page` da lista, filtrada por estado e centro (ou todos), na ordem do servidor. */
export const loadMachinePage = createMachineThunk<
  Machine[],
  { page: number; status: ResourceStatusFilter; workCenterId: string | null }
>('resources/machines/loadPage', ({ page, status, workCenterId }, extra) =>
  extra.machineGateway.list(
    { limit: RESOURCE_PAGE_SIZE, offset: resourcePageOffset(page), status, workCenterId },
    extra.requestScope.signal(),
  ),
)

export const loadMachine = createMachineThunk<Machine, { id: string }>(
  'resources/machines/load',
  ({ id }, extra) => extra.machineGateway.get(id, extra.requestScope.signal()),
)

export const createMachine = createMachineThunk<Machine, MachineInput>(
  'resources/machines/create',
  (input, extra) => extra.machineGateway.create(input),
)

export const updateMachine = createMachineThunk<Machine, { id: string; input: MachineInput }>(
  'resources/machines/update',
  ({ id, input }, extra) => extra.machineGateway.update(id, input),
)

export const setMachineStatus = createMachineThunk<Machine, { id: string; status: ResourceStatus }>(
  'resources/machines/setStatus',
  ({ id, status }, extra) => extra.machineGateway.setStatus(id, status),
)
