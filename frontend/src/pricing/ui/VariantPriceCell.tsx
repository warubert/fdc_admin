'use client'

import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadVariantPrice } from '../application/priceThunks'
import { formatBrl } from '../domain/money'
import { selectPriceEntry } from '../state/priceSelectors'
import { PRICE_FAILED, PRICE_LOADING, PRICE_MISSING } from './priceMessages'
import { PRICE_CELL_CLASS, PRICE_FAILED_CLASS, PRICE_RETRY_BUTTON_CLASS } from './priceStyles'

export interface VariantPriceCellProps {
  variantId: string
  sku: string
}

/** Célula "Preço" da variante: valor em reais, "Sem preço", carregando ou falha com nova tentativa. */
export function VariantPriceCell({ variantId, sku }: VariantPriceCellProps) {
  const dispatch = useAppDispatch()
  const entry = useAppSelector((state) => selectPriceEntry(state, variantId))
  const loading = entry === undefined || entry.status === 'loading'

  let content
  if (loading) content = PRICE_LOADING
  else if (entry.status === 'priced') content = formatBrl(entry.amount)
  else if (entry.status === 'missing') content = PRICE_MISSING
  else {
    content = (
      <span className={PRICE_FAILED_CLASS}>
        {PRICE_FAILED}
        <button
          type="button"
          className={PRICE_RETRY_BUTTON_CLASS}
          aria-label={`Tentar carregar o preço de ${sku}`}
          onClick={() => void dispatch(loadVariantPrice({ variantId }))}
        >
          Tentar de novo
        </button>
      </span>
    )
  }

  return (
    <td data-label="Preço" className={PRICE_CELL_CLASS} aria-busy={loading ? true : undefined}>
      {content}
    </td>
  )
}
