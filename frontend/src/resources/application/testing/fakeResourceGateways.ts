// Apenas para testes: gateways de recursos configuráveis por resposta, com registro de chamadas.
import type { EffectiveRate, LaborRate, MachineRate } from '../../domain/rate'
import type {
  Employee,
  JobFunction,
  Machine,
  ResourceStatus,
  WorkCenter,
} from '../../domain/resource'
import type { ResourceConflictReason } from '../../domain/resourceError'
import type { CatalogErrorKind } from '../../../catalog/domain/category'
import type {
  EmployeeGateway,
  JobFunctionGateway,
  MachineGateway,
  PageRequest,
  Result,
  WorkCenterGateway,
} from '../ports'

export const okResult = <T>(value: T): Result<T> => ({ ok: true, value })
export const failResult = (
  kind: CatalogErrorKind,
  reason?: ResourceConflictReason,
): Result<never> => ({
  ok: false,
  error: reason ? { kind, reason } : { kind },
})

export type Fn = (...args: never[]) => Promise<{ ok: boolean }>

export type Responders<G> = {
  [K in keyof G]: G[K] extends (...args: infer A) => Promise<infer R>
    ? R | Promise<R> | ((...args: A) => R | Promise<R>)
    : never
}

export type FakeGateway<G> = G & {
  /** Argumentos de cada chamada, por operação, na ordem em que ocorreram. */
  calls: { [K in keyof G]: G[K] extends (...args: infer A) => unknown ? A[] : never }
  /** Troca a resposta de uma operação. */
  respond<K extends keyof G>(method: K, responder: Responders<G>[K]): void
}

export function createFake<G extends { [K in keyof G]: Fn }>(
  defaults: Responders<G>,
  overrides: Partial<Responders<G>>,
): FakeGateway<G> {
  const responders = { ...defaults, ...overrides } as Record<string, unknown>
  const calls: Record<string, unknown[][]> = {}
  const fake: Record<string, unknown> = { calls }
  for (const method of Object.keys(defaults)) {
    calls[method] = []
    fake[method] = (...args: unknown[]) => {
      calls[method].push(args)
      const responder = responders[method]
      return Promise.resolve(
        typeof responder === 'function'
          ? (responder as (...a: unknown[]) => unknown)(...args)
          : responder,
      )
    }
  }
  fake.respond = (method: string, responder: unknown) => {
    responders[method] = responder
  }
  return fake as FakeGateway<G>
}

export const TODAY = '2026-12-19'
/** 2026-12-19T12:00:00Z */
export const NOW = Date.UTC(2026, 11, 19, 12)

export const WORK_CENTER_ID = '11111111-1111-4111-8111-111111111111'
export const MACHINE_ID = '22222222-2222-4222-8222-222222222222'
export const JOB_FUNCTION_ID = '33333333-3333-4333-8333-333333333333'
export const EMPLOYEE_ID = '44444444-4444-4444-8444-444444444444'
export const RATE_ID = '55555555-5555-4555-8555-555555555555'
export const NEW_ID = '99999999-9999-4999-8999-999999999999'

const uuid = (prefix: string, index: number) =>
  `${prefix}0000000-0000-4000-8000-${String(index).padStart(12, '0')}`

export function workCenter(overrides: Partial<WorkCenter> = {}): WorkCenter {
  return {
    id: WORK_CENTER_ID,
    name: 'Costura',
    code: 'COST',
    description: 'Linha de costura',
    status: 'active',
    ...overrides,
  }
}

export function machine(overrides: Partial<Machine> = {}): Machine {
  return {
    id: MACHINE_ID,
    name: 'Reta 1',
    code: 'RT1',
    workCenterId: WORK_CENTER_ID,
    workCenterCode: 'COST',
    status: 'active',
    ...overrides,
  }
}

export function jobFunction(overrides: Partial<JobFunction> = {}): JobFunction {
  return { id: JOB_FUNCTION_ID, name: 'Costureira', status: 'active', ...overrides }
}

export function employee(overrides: Partial<Employee> = {}): Employee {
  return {
    id: EMPLOYEE_ID,
    name: 'Maria Souza',
    jobFunctionId: JOB_FUNCTION_ID,
    jobFunctionName: 'Costureira',
    registrationCode: 'M-001',
    status: 'active',
    ...overrides,
  }
}

export const workCenters = (count: number): WorkCenter[] =>
  Array.from({ length: count }, (_, index) =>
    workCenter({
      id: uuid('a', index + 1),
      name: `Centro ${index + 1}`,
      code: `C${String(index + 1).padStart(3, '0')}`,
    }),
  )

export const machines = (count: number): Machine[] =>
  Array.from({ length: count }, (_, index) =>
    machine({ id: uuid('b', index + 1), name: `Máquina ${index + 1}`, code: `M${index + 1}` }),
  )

export const jobFunctions = (count: number): JobFunction[] =>
  Array.from({ length: count }, (_, index) =>
    jobFunction({ id: uuid('c', index + 1), name: `Função ${index + 1}` }),
  )

export const employees = (count: number): Employee[] =>
  Array.from({ length: count }, (_, index) =>
    employee({ id: uuid('d', index + 1), name: `Pessoa ${index + 1}`, registrationCode: null }),
  )

export function laborRate(overrides: Partial<LaborRate> = {}): LaborRate {
  return {
    ownerKind: 'work_center',
    id: RATE_ID,
    workCenterId: WORK_CENTER_ID,
    hourlyRate: '25.50',
    effectiveFrom: '2026-12-01',
    status: 'active',
    createdAt: '2026-12-01T10:00:00Z',
    cancelledAt: null,
    ...overrides,
  }
}

export function machineRate(overrides: Partial<MachineRate> = {}): MachineRate {
  return {
    ownerKind: 'machine',
    id: RATE_ID,
    machineId: MACHINE_ID,
    depreciationPerHour: '1.20',
    energyPerHour: '0.35',
    maintenancePerHour: '0.45',
    hourlyRate: '2',
    effectiveFrom: '2026-12-01',
    status: 'active',
    createdAt: '2026-12-01T10:00:00Z',
    cancelledAt: null,
    ...overrides,
  }
}

/** Responde `list` com a fatia da lista completa pedida por `limit`/`offset`. */
export function paginate<T>(all: T[]) {
  return ({ limit, offset }: PageRequest) => okResult(all.slice(offset, offset + limit))
}

const effectiveOn = (date: string): Result<EffectiveRate> => okResult({ date, rate: null })

export type FakeWorkCenterGateway = FakeGateway<WorkCenterGateway>
export type FakeMachineGateway = FakeGateway<MachineGateway>
export type FakeJobFunctionGateway = FakeGateway<JobFunctionGateway>
export type FakeEmployeeGateway = FakeGateway<EmployeeGateway>

/** Padrão: lista vazia, `get` coerente com o id, escritas devolvem o pedido aplicado. */
export function createFakeWorkCenterGateway(
  responses: Partial<Responders<WorkCenterGateway>> = {},
): FakeWorkCenterGateway {
  return createFake<WorkCenterGateway>(
    {
      list: okResult([]),
      get: (id) => okResult(workCenter({ id })),
      create: (input) => okResult(workCenter({ ...input, id: NEW_ID })),
      update: (id, input) => okResult(workCenter({ ...input, id })),
      setStatus: (id, status: ResourceStatus) => okResult(workCenter({ id, status })),
      listLaborRates: okResult([]),
      getEffectiveLaborRate: (_id, date) => effectiveOn(date),
      addLaborRate: (id, _key, request) =>
        okResult(laborRate({ id: NEW_ID, workCenterId: id, ...request })),
      cancelLaborRate: (id, rateId) =>
        okResult(
          laborRate({
            id: rateId,
            workCenterId: id,
            status: 'cancelled',
            cancelledAt: '2026-12-19T12:00:00Z',
          }),
        ),
    },
    responses,
  )
}

export function createFakeMachineGateway(
  responses: Partial<Responders<MachineGateway>> = {},
): FakeMachineGateway {
  return createFake<MachineGateway>(
    {
      list: okResult([]),
      get: (id) => okResult(machine({ id })),
      create: (input) => okResult(machine({ ...input, id: NEW_ID })),
      update: (id, input) => okResult(machine({ ...input, id })),
      setStatus: (id, status: ResourceStatus) => okResult(machine({ id, status })),
      listMachineRates: okResult([]),
      getEffectiveMachineRate: (_id, date) => effectiveOn(date),
      addMachineRate: (id, _key, request) =>
        okResult(machineRate({ id: NEW_ID, machineId: id, ...request, hourlyRate: '2' })),
      cancelMachineRate: (id, rateId) =>
        okResult(
          machineRate({
            id: rateId,
            machineId: id,
            status: 'cancelled',
            cancelledAt: '2026-12-19T12:00:00Z',
          }),
        ),
    },
    responses,
  )
}

export function createFakeJobFunctionGateway(
  responses: Partial<Responders<JobFunctionGateway>> = {},
): FakeJobFunctionGateway {
  return createFake<JobFunctionGateway>(
    {
      list: okResult([]),
      get: (id) => okResult(jobFunction({ id })),
      create: (input) => okResult(jobFunction({ ...input, id: NEW_ID })),
      update: (id, input) => okResult(jobFunction({ ...input, id })),
      setStatus: (id, status: ResourceStatus) => okResult(jobFunction({ id, status })),
    },
    responses,
  )
}

export function createFakeEmployeeGateway(
  responses: Partial<Responders<EmployeeGateway>> = {},
): FakeEmployeeGateway {
  return createFake<EmployeeGateway>(
    {
      list: okResult([]),
      get: (id) => okResult(employee({ id })),
      create: (input) =>
        okResult(employee({ ...input, id: NEW_ID, jobFunctionName: 'Costureira' })),
      update: (id, input) => okResult(employee({ ...input, id })),
      setStatus: (id, status: ResourceStatus) => okResult(employee({ id, status })),
    },
    responses,
  )
}
