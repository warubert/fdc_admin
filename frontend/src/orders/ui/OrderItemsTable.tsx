import { formatBrl } from '../../catalog/domain/money'
import type { OrderItem } from '../domain/order'
import {
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_MONO_CELL_CLASS,
  TABLE_ROW_CLASS,
} from './orderStyles'

const HEADERS = [
  'Produto',
  'Variante',
  'SKU',
  'Opções',
  'Qtd.',
  'Preço unitário',
  'Subtotal',
  'Desconto',
  'Total',
  'Altura',
]

/** Itens copiados no pedido, com os valores exatos do servidor. */
export function OrderItemsTable({ items }: { items: readonly OrderItem[] }) {
  return (
    // Muitas colunas: em telas médias a tabela rola dentro da própria área.
    <div className="overflow-x-auto">
      <table className={TABLE_CLASS}>
        <thead className={TABLE_HEAD_CLASS}>
          <tr>
            {HEADERS.map((label) => (
              <th key={label} scope="col" className={TABLE_HEADER_CLASS}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => {
            const options = item.options.map(({ name, value }) => `${name}: ${value}`).join(', ')
            const cells = [
              item.productName,
              item.variantName,
              item.sku,
              options || '—',
              item.quantity,
              formatBrl(item.unitPrice),
              formatBrl(item.lineSubtotal),
              formatBrl(item.discount),
              formatBrl(item.lineTotal),
              item.requiresHeight && item.heightCm !== null ? `${item.heightCm} cm` : '—',
            ]
            return (
              // Os itens são uma cópia imutável: a posição os identifica.
              <tr key={index} className={TABLE_ROW_CLASS}>
                {cells.map((cell, column) => (
                  <td
                    key={HEADERS[column]}
                    data-label={HEADERS[column]}
                    className={HEADERS[column] === 'SKU' ? TABLE_MONO_CELL_CLASS : TABLE_CELL_CLASS}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
