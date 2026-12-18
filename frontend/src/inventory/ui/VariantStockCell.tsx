'use client'

import Link from 'next/link'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadVariantStock } from '../application/stockThunks'
import { formatQuantity } from '../domain/stockFormat'
import { selectStockEntry } from '../state/stockSelectors'
import { STOCK_FAILED, STOCK_LOADING } from './stockMessages'
import { variantStockHref } from './stockRoute'
import {
  STOCK_CELL_CLASS,
  STOCK_FAILED_CLASS,
  STOCK_RETRY_BUTTON_CLASS,
  STOCK_ROW_CLASS,
} from './stockStyles'
import { MESSAGE_LINK_CLASS } from '../../catalog/ui/catalogStyles'

export interface VariantStockCellProps {
  productId: string
  variantId: string
  sku: string
}

/** Célula "Estoque" da variante: saldo e link para a página de estoque, carregando ou falha. */
export function VariantStockCell({ productId, variantId, sku }: VariantStockCellProps) {
  const dispatch = useAppDispatch()
  const entry = useAppSelector((state) => selectStockEntry(state, variantId))
  const loading = entry === undefined || entry.status === 'loading'

  const link = (
    <Link
      href={variantStockHref(productId, variantId)}
      aria-label={`Estoque de ${sku}`}
      className={MESSAGE_LINK_CLASS}
    >
      Estoque
    </Link>
  )

  let content
  if (loading) content = STOCK_LOADING
  else if (entry.status === 'ready') {
    content = (
      <span className={STOCK_ROW_CLASS}>
        {formatQuantity(entry.quantity)}
        {link}
      </span>
    )
  } else {
    content = (
      <span className={STOCK_FAILED_CLASS}>
        {STOCK_FAILED}
        <button
          type="button"
          className={STOCK_RETRY_BUTTON_CLASS}
          aria-label={`Tentar carregar o estoque de ${sku}`}
          onClick={() => void dispatch(loadVariantStock({ variantId }))}
        >
          Tentar de novo
        </button>
        {link}
      </span>
    )
  }

  return (
    <td data-label="Estoque" className={STOCK_CELL_CLASS} aria-busy={loading ? true : undefined}>
      {content}
    </td>
  )
}
