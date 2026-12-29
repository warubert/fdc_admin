import Link from 'next/link'
import { formatBrl } from '../../catalog/domain/money'
import { formatStoreDateTime } from '../../shared/domain/storeTime'
import type { OrderSummary } from '../domain/order'
import {
  FULFILLMENT_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../domain/orderLabels'
import { orderPath } from './orderRoute'
import {
  MESSAGE_LINK_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_HEADER_NOWRAP_CLASS,
  TABLE_ROW_CLASS,
} from './orderStyles'

const HEADERS = [
  'Número',
  'Criado em',
  'Contato',
  'Itens',
  'Total',
  'Pedido',
  'Pagamento',
  'Atendimento',
]

/** Pedidos do mais novo ao mais antigo; em tela pequena cada linha vira um cartão. */
export function OrderList({ items }: { items: readonly OrderSummary[] }) {
  return (
    <table className={TABLE_CLASS}>
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          {HEADERS.map((label) => (
            <th
              key={label}
              scope="col"
              className={label === 'Contato' ? TABLE_HEADER_CLASS : TABLE_HEADER_NOWRAP_CLASS}
            >
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {items.map((order) => (
          <tr key={order.id} className={TABLE_ROW_CLASS}>
            <td data-label="Número" className={TABLE_CELL_CLASS}>
              <Link href={orderPath(order.id)} className={MESSAGE_LINK_CLASS}>
                Pedido nº {order.number}
              </Link>
            </td>
            <td data-label="Criado em" className={TABLE_CELL_CLASS}>
              {formatStoreDateTime(order.createdAt)}
            </td>
            <td data-label="Contato" className={TABLE_CELL_CLASS}>
              {order.contactName}
            </td>
            <td data-label="Itens" className={TABLE_CELL_CLASS}>
              {order.itemCount}
            </td>
            <td data-label="Total" className={TABLE_CELL_CLASS}>
              {formatBrl(order.total)}
            </td>
            <td data-label="Pedido" className={TABLE_CELL_CLASS}>
              {ORDER_STATUS_LABELS[order.status]}
            </td>
            <td data-label="Pagamento" className={TABLE_CELL_CLASS}>
              {PAYMENT_STATUS_LABELS[order.paymentStatus]}
            </td>
            <td data-label="Atendimento" className={TABLE_CELL_CLASS}>
              {FULFILLMENT_STATUS_LABELS[order.fulfillmentStatus]}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
