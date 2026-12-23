import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit'
import type { IdentityDeps } from '../../identity/application/ports'
import type { IdentityRootState } from '../../identity/state/types'
import {
  type EffectiveOverheadRate,
  type OverheadRate,
  type OverheadRateRequest,
} from '../domain/overheadRate'
import { COSTING_PAGE_SIZE, costingPageOffset } from '../domain/costingPagination'
import { costingThunks } from './costingThunk'
import type { CostingDeps } from './ports'

const createOverheadThunk = costingThunks<CostingDeps>()

/** Página `page` do histórico (ordem crescente de início, com canceladas). */
export const loadOverheadRatePage = createOverheadThunk<OverheadRate[], { page: number }>(
  'costing/overhead/loadPage',
  ({ page }, extra) =>
    extra.overheadRateGateway.listOverheadRates(
      { limit: COSTING_PAGE_SIZE, offset: costingPageOffset(page) },
      extra.requestScope.signal(),
    ),
)

/** Taxa vigente e a data de referência (hoje em UTC) do servidor. */
export const loadEffectiveOverheadRate = createOverheadThunk<EffectiveOverheadRate>(
  'costing/overhead/loadEffective',
  (_arg, extra) => extra.overheadRateGateway.getEffectiveOverheadRate(extra.requestScope.signal()),
)

/** Uma criação por chamada, com a chave da intenção; nunca repetida automaticamente. */
export const createOverheadRate = createOverheadThunk<
  OverheadRate,
  { idempotencyKey: string; request: OverheadRateRequest }
>('costing/overhead/create', ({ idempotencyKey, request }, extra) =>
  extra.overheadRateGateway.createOverheadRate(idempotencyKey, request),
)

/** Sem corpo e sem chave; nunca repetido. */
export const cancelOverheadRate = createOverheadThunk<OverheadRate, { rateId: string }>(
  'costing/overhead/cancel',
  ({ rateId }, extra) => extra.overheadRateGateway.cancelOverheadRate(rateId),
)

/** Chave de idempotência nova para uma intenção de inclusão (gerador injetado no store). */
export const issueOverheadIdempotencyKey =
  (): ThunkAction<string, IdentityRootState, IdentityDeps & CostingDeps, UnknownAction> =>
  (_dispatch, _getState, extra) =>
    extra.newIdempotencyKey()
