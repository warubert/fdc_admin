import { createSelector } from '@reduxjs/toolkit'
import type { CivilDate } from '../domain/rate'
import { minimumStart, rateTimeline, type RateRow } from '../domain/rateTimeline'
import { RATE_ROWS_PER_PAGE } from '../domain/resourcesPagination'
import type { ResourcesRootState } from './resourceSelectors'

export const selectRateOwner = (state: ResourcesRootState) => state.resourceRates.owner
export const selectRateHistory = (state: ResourcesRootState) => state.resourceRates.history
export const selectEffectiveRate = (state: ResourcesRootState) => state.resourceRates.effective

const selectRates = (state: ResourcesRootState) => state.resourceRates.history.rates
const selectToday = (_state: ResourcesRootState, today: CivilDate) => today

/** Linhas do histórico com fim derivado e situação em relação a `today` (UTC). */
export const selectRateRows = createSelector([selectRates, selectToday], (rates, today) =>
  rateTimeline(rates, today),
)

/** Primeira data aceita para uma nova taxa (orientação; o servidor decide). */
export const selectMinimumStart = createSelector([selectRates, selectToday], (rates, today) =>
  minimumStart(rates, today),
)

/** Uma página local de 25 linhas; páginas fora do intervalo são limitadas. */
export function paginateRateRows(rows: readonly RateRow[], page: number) {
  const pageCount = Math.max(1, Math.ceil(rows.length / RATE_ROWS_PER_PAGE))
  const current = Math.min(Math.max(1, page), pageCount)
  const start = (current - 1) * RATE_ROWS_PER_PAGE
  return {
    rows: rows.slice(start, start + RATE_ROWS_PER_PAGE),
    page: current,
    pageCount,
    total: rows.length,
  }
}

export const selectRatePage = (state: ResourcesRootState, page: number, today: CivilDate) =>
  paginateRateRows(selectRateRows(state, today), page)
