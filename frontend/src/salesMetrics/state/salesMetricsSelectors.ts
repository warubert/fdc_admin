import type { IdentityRootState } from '../../identity/state/types'
import type { SalesMetricsState } from './salesMetricsSlice'

/** Parte do estado raiz que os indicadores conhecem. */
export interface SalesMetricsRootState extends IdentityRootState {
  salesMetrics: SalesMetricsState
}

/** Só os números da consulta pedida; `null` se os guardados são de outra. */
export const selectSalesMetrics = (state: SalesMetricsRootState, key: string) =>
  state.salesMetrics.key === key ? state.salesMetrics.data : null

/** Os últimos números lidos, de qualquer período; quem usa mostra o período deles. */
export const selectLastSalesMetrics = (state: SalesMetricsRootState) => state.salesMetrics.data
