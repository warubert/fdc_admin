import type { PriceEntry, PricesState } from './pricesSlice'

/** Parte do estado raiz que o preço conhece. */
export interface PricesRootState {
  prices: PricesState
}

/** `undefined` = ainda não pedido (exibido como carregando). */
export const selectPriceEntry = (
  state: PricesRootState,
  variantId: string,
): PriceEntry | undefined => state.prices.entries[variantId]

/** Todas as entradas, para decidir as ações da tabela de variantes. */
export const selectPriceEntries = (state: PricesRootState) => state.prices.entries
