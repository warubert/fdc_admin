import type { Employee } from '../../resources/domain/resource'
import { loadIndexPages, type ResourceIndex } from '../../resources/application/indexPages'
import { createEmployeeThunk } from '../../resources/application/resourcesThunk'

/**
 * Colaboradores (qualquer estado) para o formulário e a coluna de mão de obra. Dado pessoal: só é
 * despachado com `resources.employees.read` e o resultado fica no estado local da tela — nunca
 * no store (research R11).
 */
export const loadEmployeeReferences = createEmployeeThunk<ResourceIndex<Employee>>(
  'production/references/employees',
  (_, extra) =>
    loadIndexPages((page) => extra.employeeGateway.list(page, extra.requestScope.signal())),
)
