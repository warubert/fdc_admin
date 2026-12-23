'use client'

import Link from 'next/link'
import { TABLE_CELL_CLASS } from '../../catalog/ui/catalogStyles'
import { variantOrdersHref } from './productionRoute'
import { PRODUCTION_CELL_LINK_CLASS } from './productionStyles'

export interface VariantProductionCellProps {
  productId: string
  variantId: string
  sku: string
}

/** Célula "Produção" da variante: só o link; nenhuma consulta é feita na página do produto. */
export function VariantProductionCell({ productId, variantId, sku }: VariantProductionCellProps) {
  return (
    <td data-label="Produção" className={TABLE_CELL_CLASS}>
      <Link
        href={variantOrdersHref(productId, variantId)}
        aria-label={`Produção de ${sku}`}
        className={PRODUCTION_CELL_LINK_CLASS}
      >
        Produção
      </Link>
    </td>
  )
}
