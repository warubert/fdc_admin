import Link from 'next/link'
import {
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import { dueDateText, orderStatusLabel } from '../domain/productionFormat'
import type { OrderSummary } from '../domain/productionOrder'
import { orderHref, type VariantRef } from './productionRoute'
import { PRODUCTION_CELL_LINK_CLASS, PRODUCTION_NUMBER_CLASS } from './productionStyles'

const HEADERS = ['Número', 'Estado', 'Quantidade', 'Prazo', 'Ficha', 'Criada em'] as const

export interface OrderTableProps {
  items: readonly OrderSummary[]
  /** Contexto da variante (lista da variante): levado nos links da ordem. */
  variant?: VariantRef | null
}

/** Ordens de produção; sem SKU (a lista não conhece a variante). */
export function OrderTable({ items, variant = null }: OrderTableProps) {
  return (
    <table className={TABLE_CLASS} aria-label="Ordens de produção">
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          {HEADERS.map((header) => (
            <th key={header} scope="col" className={TABLE_HEADER_CLASS}>
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className={TABLE_ROW_CLASS}>
            <td data-label="Número" className={TABLE_CELL_CLASS}>
              <Link href={orderHref(item.id, variant)} className={PRODUCTION_CELL_LINK_CLASS}>
                Ordem {item.number}
              </Link>
            </td>
            <td data-label="Estado" className={TABLE_CELL_CLASS}>
              {orderStatusLabel(item.status)}
            </td>
            <td
              data-label="Quantidade"
              className={`${TABLE_CELL_CLASS} ${PRODUCTION_NUMBER_CLASS}`}
            >
              {item.quantity}
            </td>
            <td data-label="Prazo" className={TABLE_CELL_CLASS}>
              {dueDateText(item.dueDate)}
            </td>
            <td data-label="Ficha" className={TABLE_CELL_CLASS}>
              Versão {item.specificationVersionNumber}
            </td>
            <td data-label="Criada em" className={TABLE_CELL_CLASS}>
              {formatOccurredAt(item.createdAt)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
