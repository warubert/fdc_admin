import type { PageRequest } from '../../catalog/application/ports'
import type { RequestScope } from '../../identity/application/ports'
import type {
  CivilDate,
  EffectiveRate,
  LaborRate,
  LaborRateRequest,
  MachineRate,
  MachineRateRequest,
} from '../domain/rate'
import type {
  Employee,
  EmployeeInput,
  JobFunction,
  JobFunctionInput,
  Machine,
  MachineInput,
  ResourceStatus,
  ResourceStatusFilter,
  WorkCenter,
  WorkCenterInput,
} from '../domain/resource'
import type { ResourceResult as Result } from '../infrastructure/resourcesHttp'

export type { PageRequest }
export type { Result }

/** Consulta de uma lista; `status: null` = todos os estados. */
export interface StatusPageRequest extends PageRequest {
  status: ResourceStatusFilter
}

export interface MachinePageRequest extends StatusPageRequest {
  workCenterId: string | null
}

/** Porta dos centros de trabalho e das taxas de mão de obra; nunca lança. */
export interface WorkCenterGateway {
  list(page: StatusPageRequest, signal?: AbortSignal): Promise<Result<WorkCenter[]>>
  get(id: string, signal?: AbortSignal): Promise<Result<WorkCenter>>
  create(input: WorkCenterInput): Promise<Result<WorkCenter>>
  update(id: string, input: WorkCenterInput): Promise<Result<WorkCenter>>
  setStatus(id: string, status: ResourceStatus): Promise<Result<WorkCenter>>
  listLaborRates(id: string, page: PageRequest, signal?: AbortSignal): Promise<Result<LaborRate[]>>
  getEffectiveLaborRate(
    id: string,
    date: CivilDate,
    signal?: AbortSignal,
  ): Promise<Result<EffectiveRate>>
  /** `idempotencyKey` identifica a intenção; a mesma chave nunca cria duas taxas. */
  addLaborRate(
    id: string,
    idempotencyKey: string,
    request: LaborRateRequest,
  ): Promise<Result<LaborRate>>
  cancelLaborRate(id: string, rateId: string): Promise<Result<LaborRate>>
}

/** Porta das máquinas e das taxas de máquina; nunca lança. */
export interface MachineGateway {
  list(page: MachinePageRequest, signal?: AbortSignal): Promise<Result<Machine[]>>
  get(id: string, signal?: AbortSignal): Promise<Result<Machine>>
  create(input: MachineInput): Promise<Result<Machine>>
  update(id: string, input: MachineInput): Promise<Result<Machine>>
  setStatus(id: string, status: ResourceStatus): Promise<Result<Machine>>
  listMachineRates(
    id: string,
    page: PageRequest,
    signal?: AbortSignal,
  ): Promise<Result<MachineRate[]>>
  getEffectiveMachineRate(
    id: string,
    date: CivilDate,
    signal?: AbortSignal,
  ): Promise<Result<EffectiveRate>>
  /** O corpo nunca leva o total (`hourly_rate`). */
  addMachineRate(
    id: string,
    idempotencyKey: string,
    request: MachineRateRequest,
  ): Promise<Result<MachineRate>>
  cancelMachineRate(id: string, rateId: string): Promise<Result<MachineRate>>
}

export interface JobFunctionGateway {
  list(page: StatusPageRequest, signal?: AbortSignal): Promise<Result<JobFunction[]>>
  get(id: string, signal?: AbortSignal): Promise<Result<JobFunction>>
  create(input: JobFunctionInput): Promise<Result<JobFunction>>
  update(id: string, input: JobFunctionInput): Promise<Result<JobFunction>>
  setStatus(id: string, status: ResourceStatus): Promise<Result<JobFunction>>
}

/** Dados pessoais: só consultada com `resources.employees.read`. */
export interface EmployeeGateway {
  list(page: StatusPageRequest, signal?: AbortSignal): Promise<Result<Employee[]>>
  get(id: string, signal?: AbortSignal): Promise<Result<Employee>>
  create(input: EmployeeInput): Promise<Result<Employee>>
  update(id: string, input: EmployeeInput): Promise<Result<Employee>>
  setStatus(id: string, status: ResourceStatus): Promise<Result<Employee>>
}

/** Dependências por agregado: cada grupo de thunks pede só a porta que usa (ISP). */
export interface WorkCenterDeps {
  workCenterGateway: WorkCenterGateway
  /** O mesmo escopo da identidade: abortado na troca de loja e no fim da sessão. */
  requestScope: RequestScope
  newIdempotencyKey: () => string
}

export interface MachineDeps {
  machineGateway: MachineGateway
  requestScope: RequestScope
  newIdempotencyKey: () => string
}

export interface JobFunctionDeps {
  jobFunctionGateway: JobFunctionGateway
  requestScope: RequestScope
}

export interface EmployeeDeps {
  employeeGateway: EmployeeGateway
  requestScope: RequestScope
}

export type ResourcesDeps = WorkCenterDeps & MachineDeps & JobFunctionDeps & EmployeeDeps
