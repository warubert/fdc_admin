'use client'

import Link from 'next/link'
import { TABLE_CELL_CLASS } from '../../catalog/ui/catalogStyles'
import { ENGINEERING_LINK_CLASS } from './engineeringStyles'
import { specificationHref } from './specificationRoute'

export interface VariantSpecificationCellProps {
  productId: string
  variantId: string
  sku: string
}

/** Célula "Ficha técnica" da variante: só o link; nenhuma consulta é feita na página do produto. */
export function VariantSpecificationCell({
  productId,
  variantId,
  sku,
}: VariantSpecificationCellProps) {
  return (
    <td data-label="Ficha técnica" className={TABLE_CELL_CLASS}>
      <Link
        href={specificationHref(productId, variantId)}
        aria-label={`Ficha técnica de ${sku}`}
        className={ENGINEERING_LINK_CLASS}
      >
        Ficha técnica
      </Link>
    </td>
  )
}
