// Fábrica de thunks de uma chamada de gateway: descarte por contexto, `403` e espera do `429`.
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit'
import {
  catalogThunkCreator,
  settle,
  type ThunkTools,
} from '../../catalog/application/catalogThunk'
import type { CatalogErrorKind } from '../../catalog/domain/category'
import type { Clock, IdentityDeps } from '../../identity/application/ports'
import type { IdentityRootState } from '../../identity/state/types'

export interface GatewayError {
  readonly kind: CatalogErrorKind
  readonly retryAfterSeconds?: number
  readonly retryUntil?: number
}

type Outcome<T, E> = { ok: true; value: T } | { ok: false; error: E }

type GatewayDispatch<Deps> = ThunkDispatch<
  IdentityRootState,
  IdentityDeps & Deps & { clock: Clock },
  UnknownAction
>

export function gatewayThunks<Deps, E extends GatewayError>() {
  const create = catalogThunkCreator<Deps & { clock: Clock }, E>()
  return function thunk<T, A = void>(
    type: string,
    call: (
      extra: IdentityDeps & Deps & { clock: Clock },
      arg: A,
      dispatch: ThunkTools['dispatch'] & GatewayDispatch<Deps>,
    ) => Promise<Outcome<T, E>>,
  ) {
    return create<T, A>(type, async (arg, tools) => {
      const { extra } = tools
      const outcome = await settle<T, E>(tools, () => call(extra, arg, tools.dispatch as never))
      if (outcome.discarded) {
        return tools.rejectWithValue({ kind: 'unexpected' } as E, { discarded: true })
      }
      if (!outcome.result.ok) {
        const { error } = outcome.result
        const wait = error.retryAfterSeconds
        return tools.rejectWithValue(
          wait === undefined ? error : { ...error, retryUntil: extra.clock.now() + wait * 1000 },
          { discarded: false },
        )
      }
      return tools.fulfillWithValue(outcome.result.value as never)
    })
  }
}

/** Resposta que não diz se o servidor aplicou a mutação: nada é reenviado; a tela relê. */
export const isAmbiguous = (error: { kind: string } | null): boolean =>
  error !== null && (error.kind === 'network' || error.kind === 'unexpected')
