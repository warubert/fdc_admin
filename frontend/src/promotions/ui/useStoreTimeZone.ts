'use client'

import { useCallback } from 'react'
import { STORE_TIME_ZONE } from '../../shared/domain/storeTime'
import type { GatewayError } from '../../shared/application/gatewayThunk'
import type { ThunkOutcome } from '../../shared/ui/useAction'
import { errorText } from '../../shared/ui/errorText'
import { useLoad } from '../../shared/ui/useLoad'
import { loadStorefrontSettings } from '../../storefront/application/settingsThunks'
import {
  selectCanReadStorefront,
  selectStoreTimeZone,
} from '../../storefront/state/storefrontSelectors'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { defaultZoneNote, failedZoneNote } from './couponMessages'

const NOTHING_TO_LOAD: ThunkOutcome = { meta: { requestStatus: 'fulfilled' } }

/**
 * Fuso da loja fora da Vitrine: a própria tela o carrega. Quem não lê a Vitrine usa o fuso padrão
 * e é avisado disso; numa falha, `failure` traz a mensagem para quem precisa do fuso certo.
 */
export function useStoreTimeZone() {
  const dispatch = useAppDispatch()
  const canRead = useAppSelector(selectCanReadStorefront)
  const stored = useAppSelector(selectStoreTimeZone)
  const load = useCallback(
    (): PromiseLike<ThunkOutcome> =>
      canRead ? dispatch(loadStorefrontSettings()) : Promise.resolve(NOTHING_TO_LOAD),
    [canRead, dispatch],
  )
  const { loading, error, waiting, reload } = useLoad<GatewayError>(load)
  const noAccess = !canRead || error?.kind === 'forbidden'
  const known = !noAccess && !error
  const timeZone = known ? stored : STORE_TIME_ZONE

  return {
    loading,
    timeZone,
    /** Aviso de que as datas não estão no fuso configurado; `null` quando estão. */
    note: known ? null : noAccess ? defaultZoneNote(timeZone) : failedZoneNote(timeZone),
    failure:
      error && !noAccess
        ? { message: errorText(error, {}, waiting), disabled: waiting > 0, onRetry: reload }
        : null,
  }
}
