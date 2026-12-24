import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit'
import { pageOffset } from '../../catalog/domain/listPagination'
import type { IdentityDeps } from '../../identity/application/ports'
import type { IdentityRootState } from '../../identity/state/types'
import type {
  ItemValuation,
  OpeningValuationRequest,
  RevaluationRequest,
  ValuationEntry,
  ValuationItemKind,
  ValuationList,
  ValuationListQuery,
} from '../domain/valuation'
import type { ValuationDeps } from './ports'
import { valuationThunks } from './valuationThunk'

/** Tamanho das páginas do histórico e da lista da loja (contrato: 25). */
export const VALUATION_PAGE_SIZE = 25

const createValuationThunk = valuationThunks<ValuationDeps>()

export interface ItemRef {
  kind: ValuationItemKind
  itemId: string
}

/** Valorização atual do item (variante ou material). */
export const loadItemValuation = createValuationThunk<ItemValuation, ItemRef>(
  'valuation/item/load',
  ({ kind, itemId }, extra) =>
    extra.valuationGateway.getItemValuation(kind, itemId, extra.requestScope.signal()),
)

/** Página `page` do histórico valorizado, do mais recente ao mais antigo. */
export const loadValuationEntries = createValuationThunk<
  ValuationEntry[],
  ItemRef & { page: number }
>('valuation/entries/load', ({ kind, itemId, page }, extra) =>
  extra.valuationGateway.listValuationEntries(
    kind,
    itemId,
    { limit: VALUATION_PAGE_SIZE, offset: pageOffset(page, VALUATION_PAGE_SIZE) },
    extra.requestScope.signal(),
  ),
)

/** Totais gerais da loja: sem filtros, com `limit=1` (a lista em si não é usada; research R13). */
export const loadTenantTotals = createValuationThunk<ValuationList>(
  'valuation/tenant/load',
  (_, extra) =>
    extra.valuationGateway.listValuation({ limit: 1, offset: 0 }, extra.requestScope.signal()),
)

/** Filtros da lista da loja: `null` = todos. */
export interface ValuationListArg {
  page: number
  itemKind: ValuationItemKind | null
  hasCost: boolean | null
}

/** Lista da loja (variantes e materiais), com filtros opcionais de tipo e de custo. */
export const loadValuationList = createValuationThunk<ValuationList, ValuationListArg>(
  'valuation/list/load',
  ({ page, itemKind, hasCost }, extra) => {
    const query: ValuationListQuery = {
      ...(itemKind === null ? {} : { itemKind }),
      ...(hasCost === null ? {} : { hasCost }),
      limit: VALUATION_PAGE_SIZE,
      offset: pageOffset(page, VALUATION_PAGE_SIZE),
    }
    return extra.valuationGateway.listValuation(query, extra.requestScope.signal())
  },
)

/** Valorização inicial: uma escrita por chamada, com a chave da intenção; nunca repetida. */
export const openItemValuation = createValuationThunk<
  ValuationEntry,
  ItemRef & { idempotencyKey: string; request: OpeningValuationRequest }
>('valuation/opening/create', ({ kind, itemId, idempotencyKey, request }, extra) =>
  extra.valuationGateway.openingValuation(kind, itemId, idempotencyKey, request),
)

/** Reavaliação: uma escrita por chamada, com a chave da intenção; nunca repetida. */
export const revalueItem = createValuationThunk<
  ValuationEntry,
  ItemRef & { idempotencyKey: string; request: RevaluationRequest }
>('valuation/revaluation/create', ({ kind, itemId, idempotencyKey, request }, extra) =>
  extra.valuationGateway.revalue(kind, itemId, idempotencyKey, request),
)

/** Depois de uma escrita: reconsulta a valorização e o histórico (a partir da página 1). */
export const refreshItemValuation =
  (
    ref: ItemRef,
  ): ThunkAction<
    Promise<unknown>,
    IdentityRootState,
    IdentityDeps & ValuationDeps,
    UnknownAction
  > =>
  (dispatch) =>
    Promise.all([
      dispatch(loadItemValuation(ref)),
      dispatch(loadValuationEntries({ ...ref, page: 1 })),
    ])

/** Chave de idempotência nova para uma intenção de escrita (gerador injetado no store). */
export const issueValuationIdempotencyKey =
  (): ThunkAction<string, IdentityRootState, IdentityDeps & ValuationDeps, UnknownAction> =>
  (_dispatch, _getState, extra) =>
    extra.newIdempotencyKey()
