'use client'

import Link from 'next/link'
import { TABLE_CELL_CLASS } from '../../catalog/ui/catalogStyles'
import { COSTING_CELL_LINK_CLASS } from './costingStyles'
import { variantCostHref } from './costingRoute'

export interface VariantCostCellProps {
  productId: string
  variantId: string
  sku: string
}

/** Célula "Custo" da variante: só o link; nenhuma consulta é feita na página do produto. */
export function VariantCostCell({ productId, variantId, sku }: VariantCostCellProps) {
  return (
    <td data-label="Custo" className={TABLE_CELL_CLASS}>
      <Link
        href={variantCostHref(productId, variantId)}
        aria-label={`Custo de ${sku}`}
        className={COSTING_CELL_LINK_CLASS}
      >
        Custo
      </Link>
    </td>
  )
}
