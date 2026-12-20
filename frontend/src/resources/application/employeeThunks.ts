import type {
  Employee,
  EmployeeInput,
  ResourceStatus,
  ResourceStatusFilter,
} from '../domain/resource'
import { RESOURCE_PAGE_SIZE, resourcePageOffset } from '../domain/resourcesPagination'
import { createEmployeeThunk } from './resourcesThunk'

/** Dados pessoais: só despachado com `resources.employees.read`. */
export const loadEmployeePage = createEmployeeThunk<
  Employee[],
  { page: number; status: ResourceStatusFilter }
>('resources/employees/loadPage', ({ page, status }, extra) =>
  extra.employeeGateway.list(
    { limit: RESOURCE_PAGE_SIZE, offset: resourcePageOffset(page), status },
    extra.requestScope.signal(),
  ),
)

/** Reconsulta um colaborador (a lista não tem página própria): usada após um `404` ao editar. */
export const loadEmployee = createEmployeeThunk<Employee, { id: string }>(
  'resources/employees/load',
  ({ id }, extra) => extra.employeeGateway.get(id, extra.requestScope.signal()),
)

export const createEmployee = createEmployeeThunk<Employee, EmployeeInput>(
  'resources/employees/create',
  (input, extra) => extra.employeeGateway.create(input),
)

export const updateEmployee = createEmployeeThunk<Employee, { id: string; input: EmployeeInput }>(
  'resources/employees/update',
  ({ id, input }, extra) => extra.employeeGateway.update(id, input),
)

export const setEmployeeStatus = createEmployeeThunk<
  Employee,
  { id: string; status: ResourceStatus }
>('resources/employees/setStatus', ({ id, status }, extra) =>
  extra.employeeGateway.setStatus(id, status),
)
