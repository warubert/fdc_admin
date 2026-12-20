import type { IdentityDeps } from '../../identity/application/ports'
import { catalogThunkCreator, settle } from '../../catalog/application/catalogThunk'
import type { EngineeringError } from '../domain/engineeringError'

/** Valor do rejeitado de descarte; quem trata o resultado olha `meta.discarded`. */
export const DISCARDED: EngineeringError = { kind: 'unexpected' }

type Outcome<T> = { ok: true; value: T } | { ok: false; error: EngineeringError }

/**
 * Fábrica de thunks de engenharia para as deps pedidas. O corpo comum — chamar o gateway por
 * `settle` (descarte por versão de contexto e tratamento de `403`) e traduzir o resultado — fica
 * aqui, e cada thunk só informa a chamada. Consultas usam `extra.requestScope.signal()`; escritas
 * nunca recebem sinal e nunca são repetidas.
 */
function engineeringThunks<Deps>() {
  const create = catalogThunkCreator<Deps, EngineeringError>()
  return <Returned, Arg = void>(
    type: string,
    call: (arg: Arg, extra: IdentityDeps & Deps) => Promise<Outcome<Returned>>,
  ) =>
    create<Returned, Arg>(type, async (arg, tools) => {
      const { extra, rejectWithValue, fulfillWithValue } = tools
      const outcome = await settle<Returned, EngineeringError>(tools, () => call(arg, extra))
      if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
      if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
      return fulfillWithValue(outcome.result.value)
    })
}

export { engineeringThunks }
