import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit'
import { catalogThunkCreator, settle } from '../../catalog/application/catalogThunk'
import type { IdentityDeps } from '../../identity/application/ports'
import type { IdentityRootState } from '../../identity/state/types'
import type { ProductionError } from '../domain/productionError'

/** Valor do rejeitado de descarte; quem trata o resultado olha `meta.discarded`. */
export const DISCARDED: ProductionError = { kind: 'unexpected' }

export type Outcome<T> = { ok: true; value: T } | { ok: false; error: ProductionError }

export interface AfterTools<Deps> {
  dispatch: ThunkDispatch<IdentityRootState, IdentityDeps & Deps, UnknownAction>
  getState: () => IdentityRootState
}

/**
 * Fábrica de thunks de produção para as deps pedidas. O corpo comum — chamar o gateway por
 * `settle` (descarte por versão de contexto e tratamento de `403`) e traduzir o resultado — fica
 * aqui, e cada thunk só informa a chamada. Consultas usam `extra.requestScope.signal()`; escritas
 * nunca recebem sinal e nunca são repetidas. `after` roda só quando o resultado não foi descartado
 * (recarga do que mudou, inclusive depois de um `409`) e é aguardado antes de concluir o thunk.
 */
function productionThunks<Deps>() {
  const create = catalogThunkCreator<Deps, ProductionError>()
  return <Returned, Arg = void>(
    type: string,
    call: (arg: Arg, extra: IdentityDeps & Deps) => Promise<Outcome<Returned>>,
    after?: (
      arg: Arg,
      outcome: Outcome<Returned>,
      tools: AfterTools<Deps>,
    ) => Promise<unknown> | void,
  ) =>
    create<Returned, Arg>(type, async (arg, tools) => {
      const { extra, rejectWithValue, fulfillWithValue } = tools
      const outcome = await settle<Returned, ProductionError>(tools, () => call(arg, extra))
      if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
      await after?.(arg, outcome.result, tools)
      if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
      return fulfillWithValue(outcome.result.value)
    })
}

export { productionThunks }
