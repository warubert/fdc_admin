import Link from 'next/link'
import type { Variant } from '../../catalog/domain/variant'
import { MESSAGE_LINK_CLASS } from '../../catalog/ui/catalogStyles'
import { formatQuantity } from '../domain/stockFormat'
import { variantStockHref } from './stockRoute'
import { STOCK_CELL_CLASS, STOCK_ROW_CLASS } from './stockStyles'

export interface VariantStockCellProps {
  productId: string
  variant: Variant
}

/** Célula "Estoque" da variante: o saldo que veio na lista (`stock_quantity`) e o link do histórico. */
export function VariantStockCell({ productId, variant }: VariantStockCellProps) {
  return (
    <td data-label="Estoque" className={STOCK_CELL_CLASS}>
      <span className={STOCK_ROW_CLASS}>
        <span className="tabular-nums">{formatQuantity(variant.stockQuantity)}</span>
        <Link
          href={variantStockHref(productId, variant.id)}
          aria-label={`Estoque de ${variant.sku}`}
          className={MESSAGE_LINK_CLASS}
        >
          Estoque
        </Link>
      </span>
    </td>
  )
}
