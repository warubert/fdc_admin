// Recursos produtivos: tipos do cliente. Sem dependência de React, Next, Redux ou HTTP.

export type ResourceStatus = 'active' | 'inactive'

/** `null` = "Todos". No endereço: `estado=ativo|inativo`. */
export type ResourceStatusFilter = ResourceStatus | null

export interface WorkCenter {
  readonly id: string
  readonly name: string
  readonly code: string
  readonly description: string | null
  readonly status: ResourceStatus
}

/** Substituição completa em criar e editar. */
export interface WorkCenterInput {
  readonly name: string
  readonly code: string
  readonly description: string | null
}

export interface Machine {
  readonly id: string
  readonly name: string
  readonly code: string
  readonly workCenterId: string
  readonly workCenterCode: string
  readonly status: ResourceStatus
}

export interface MachineInput {
  readonly name: string
  readonly code: string
  readonly workCenterId: string
}

export interface JobFunction {
  readonly id: string
  readonly name: string
  readonly status: ResourceStatus
}

export interface JobFunctionInput {
  readonly name: string
}

/** Dado pessoal: nunca vai a log, endereço ou mensagem técnica. */
export interface Employee {
  readonly id: string
  readonly name: string
  readonly jobFunctionId: string
  readonly jobFunctionName: string
  readonly registrationCode: string | null
  readonly status: ResourceStatus
}

export interface EmployeeInput {
  readonly name: string
  readonly jobFunctionId: string
  readonly registrationCode: string | null
}

export function nextStatus(status: ResourceStatus): ResourceStatus {
  return status === 'active' ? 'inactive' : 'active'
}
