import type { IdentityDeps } from '../../identity/application/ports'
import { catalogThunkCreator, settle } from '../../catalog/application/catalogThunk'
import type { ResourceError } from '../domain/resourceError'
import type { EmployeeDeps, JobFunctionDeps, MachineDeps, Result, WorkCenterDeps } from './ports'

/** Valor do rejeitado de descarte; quem trata o resultado olha `meta.discarded`. */
export const DISCARDED: ResourceError = { kind: 'unexpected' }

/**
 * Fábrica de thunks de recursos para as deps de um agregado. O corpo comum — chamar o gateway por
 * `settle` (descarte por versão de contexto e tratamento de `403`) e traduzir o resultado — fica
 * aqui, e cada thunk só informa a chamada. Consultas usam `extra.requestScope.signal()`; escritas
 * nunca recebem sinal e nunca são repetidas.
 */
function resourceThunks<Deps>() {
  const create = catalogThunkCreator<Deps, ResourceError>()
  return <Returned, Arg = void>(
    type: string,
    call: (arg: Arg, extra: IdentityDeps & Deps) => Promise<Result<Returned>>,
  ) =>
    create<Returned, Arg>(type, async (arg, tools) => {
      const { extra, rejectWithValue, fulfillWithValue } = tools
      const outcome = await settle<Returned, ResourceError>(tools, () => call(arg, extra))
      if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
      if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
      return fulfillWithValue(outcome.result.value)
    })
}

/** Taxas de centro (mão de obra) e de máquina: pedem os dois gateways. */
export const createRateThunk = resourceThunks<WorkCenterDeps & MachineDeps>()
export const createWorkCenterThunk = resourceThunks<WorkCenterDeps>()
export const createMachineThunk = resourceThunks<MachineDeps>()
export const createJobFunctionThunk = resourceThunks<JobFunctionDeps>()
export const createEmployeeThunk = resourceThunks<EmployeeDeps>()
