import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { isBeyondOffsetLimit } from '../../catalog/domain/listPagination'
import {
  CATALOG_MESSAGE_CLASS,
  MESSAGE_LINK_CLASS,
  PAGINATION_CLASS,
  SECTION_TITLE_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { orderPath } from '../../orders/ui/orderRoute'
import { buttonClass } from '../../shared/ui/styles'
import { MOVEMENTS_PAGE_SIZE } from '../application/stockThunks'
import {
  formatDelta,
  formatOccurredAt,
  formatQuantity,
  movementTypeLabel,
  reasonLabel,
} from '../domain/stockFormat'
import type { MovementsState } from '../state/stockSlice'
import { MOVEMENT_DELTA_CLASS } from './stockStyles'

export interface StockMovementsTableProps {
  movements: MovementsState
  onNavigate: (page: number) => void
  onRetry: () => void
  /** Com `sales.orders.read`, a venda liga ao pedido. */
  canReadOrders?: boolean
}

/** Histórico paginado de movimentos da variante (contracts/ui-stock.md, seção 3). */
export function StockMovementsTable({
  movements,
  onNavigate,
  onRetry,
  canReadOrders = false,
}: StockMovementsTableProps) {
  const { status, items, page, hasNext } = movements
  const canGoOlder = hasNext && !isBeyondOffsetLimit(page + 1, MOVEMENTS_PAGE_SIZE)

  let content
  if (status === 'idle' || status === 'loading') {
    content = (
      <p className={CATALOG_MESSAGE_CLASS} role="status">
        Carregando movimentos…
      </p>
    )
  } else if (status === 'failed') {
    content = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">Não foi possível carregar os movimentos.</p>
        <button type="button" className={buttonClass()} onClick={onRetry}>
          Tentar de novo
        </button>
      </div>
    )
  } else if (items.length === 0) {
    content = (
      <p className={CATALOG_MESSAGE_CLASS}>
        {page > 1 ? 'Não há movimentos mais antigos.' : 'Nenhum movimento registrado.'}
      </p>
    )
  } else {
    content = (
      <table className={TABLE_CLASS} aria-labelledby="movimentos-titulo">
        <thead className={TABLE_HEAD_CLASS}>
          <tr>
            {['Data', 'Tipo', 'Quantidade', 'Motivo', 'Observação', 'Saldo após'].map((label) => (
              <th key={label} scope="col" className={TABLE_HEADER_CLASS}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className={TABLE_ROW_CLASS}>
              <td data-label="Data" className={TABLE_CELL_CLASS}>
                {formatOccurredAt(item.occurredAt)}
              </td>
              <td data-label="Tipo" className={TABLE_CELL_CLASS}>
                {movementTypeLabel(item.type)}
              </td>
              <td data-label="Quantidade" className={`${TABLE_CELL_CLASS} ${MOVEMENT_DELTA_CLASS}`}>
                {formatDelta(item.delta)}
              </td>
              <td data-label="Motivo" className={TABLE_CELL_CLASS}>
                {canReadOrders && item.orderId ? (
                  <Link
                    href={orderPath(item.orderId)}
                    className={MESSAGE_LINK_CLASS}
                    aria-label={`${reasonLabel(item.reason)}, ver pedido`}
                  >
                    {reasonLabel(item.reason)} (pedido)
                  </Link>
                ) : (
                  reasonLabel(item.reason)
                )}
              </td>
              <td data-label="Observação" className={`${TABLE_CELL_CLASS} wrap-anywhere`}>
                {item.note ?? '—'}
              </td>
              <td data-label="Saldo após" className={`${TABLE_CELL_CLASS} ${MOVEMENT_DELTA_CLASS}`}>
                {formatQuantity(item.balanceAfter)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  const loading = status === 'idle' || status === 'loading'
  return (
    <section className="mt-8" aria-labelledby="movimentos-titulo">
      <h2 id="movimentos-titulo" className={SECTION_TITLE_CLASS}>
        Movimentos
      </h2>
      <div className="mt-4">{content}</div>
      {(page > 1 || canGoOlder) && (
        <nav className={PAGINATION_CLASS} aria-label="Páginas de movimentos">
          <button
            type="button"
            className={buttonClass()}
            disabled={loading || page <= 1}
            onClick={() => onNavigate(page - 1)}
          >
            <ChevronLeft size={16} aria-hidden="true" />
            Mais recentes
          </button>
          <span className="text-sm text-ink-soft">Página {page}</span>
          {canGoOlder && (
            <button
              type="button"
              className={buttonClass()}
              disabled={loading}
              onClick={() => onNavigate(page + 1)}
            >
              Mais antigos
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          )}
        </nav>
      )}
    </section>
  )
}
