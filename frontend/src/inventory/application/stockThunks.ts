import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit'
import { catalogThunkCreator, DISCARDED, settle } from '../../catalog/application/catalogThunk'
import { pageOffset } from '../../catalog/domain/listPagination'
import type { IdentityDeps } from '../../identity/application/ports'
import type { IdentityRootState } from '../../identity/state/types'
import type { StockBalance, StockMovement, StockSetRequest, StockSetResult } from '../domain/stock'
import type { InventoryDeps } from './ports'

const createInventoryThunk = catalogThunkCreator<InventoryDeps>()

/** Movimentos por página do histórico (research.md R8). */
export const MOVEMENTS_PAGE_SIZE = 25

/** Saldo da variante; qualquer erro rejeita e vira falha da linha ou da página. */
export const loadVariantStock = createInventoryThunk<StockBalance, { variantId: string }>(
  'stock/loadBalance',
  async ({ variantId }, tools) => {
    const { extra, rejectWithValue } = tools
    const outcome = await settle(tools, () =>
      extra.stockGateway.getBalance(variantId, extra.requestScope.signal()),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return outcome.result.value
  },
)

/** Página `page` (base 1) do histórico, do mais recente ao mais antigo. */
export const loadStockMovements = createInventoryThunk<
  StockMovement[],
  { variantId: string; page: number }
>('stock/loadMovements', async ({ variantId, page }, tools) => {
  const { extra, rejectWithValue } = tools
  const outcome = await settle(tools, () =>
    extra.stockGateway.listMovements(
      variantId,
      { limit: MOVEMENTS_PAGE_SIZE, offset: pageOffset(page, MOVEMENTS_PAGE_SIZE) },
      extra.requestScope.signal(),
    ),
  )
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return outcome.result.value
})

/** Define o saldo com a chave da intenção; nunca repete o envio, mesmo incerto. */
export const setVariantStock = createInventoryThunk<
  StockSetResult,
  { variantId: string; request: StockSetRequest; idempotencyKey: string }
>('stock/set', async ({ variantId, request, idempotencyKey }, tools) => {
  const { extra, rejectWithValue } = tools
  const outcome = await settle(tools, () =>
    extra.stockGateway.setStock(variantId, request, idempotencyKey),
  )
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return outcome.result.value
})

/** Chave de idempotência nova para uma intenção de mutação de estoque (gerador injetado no store). */
export const issueIdempotencyKey =
  (): ThunkAction<string, IdentityRootState, IdentityDeps & InventoryDeps, UnknownAction> =>
  (_dispatch, _getState, extra) =>
    extra.newIdempotencyKey()
