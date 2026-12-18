import { ChevronLeft, ChevronRight } from 'lucide-react'
import { isBeyondOffsetLimit } from '../../catalog/domain/listPagination'
import {
  CATALOG_MESSAGE_CLASS,
  PAGINATION_CLASS,
  SECTION_TITLE_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { formatOccurredAt, movementTypeLabel } from '../../inventory/domain/stockFormat'
import { MOVEMENT_DELTA_CLASS } from '../../inventory/ui/stockStyles'
import { buttonClass } from '../../shared/ui/styles'
import { MOVEMENTS_PAGE_SIZE } from '../application/materialStockThunks'
import {
  baseEquivalent,
  formatMaterialQuantity,
  formatMovementQuantity,
  materialReasonLabel,
} from '../domain/materialStockFormat'
import type { MovementsState } from '../state/materialStockSlice'
import {
  MOVEMENTS_EMPTY,
  MOVEMENTS_FAILED,
  MOVEMENTS_LOADING,
  MOVEMENTS_NO_OLDER,
} from './materialStockMessages'

export interface MaterialMovementsTableProps {
  movements: MovementsState
  onNavigate: (page: number) => void
  onRetry: () => void
}

/** Histórico paginado de movimentos do material (contracts/ui-material-stock.md, seção 4). */
export function MaterialMovementsTable({
  movements,
  onNavigate,
  onRetry,
}: MaterialMovementsTableProps) {
  const { status, items, page, hasNext } = movements
  const canGoOlder = hasNext && !isBeyondOffsetLimit(page + 1, MOVEMENTS_PAGE_SIZE)
  const loading = status === 'idle' || status === 'loading'

  let content
  if (loading) {
    content = (
      <p className={CATALOG_MESSAGE_CLASS} role="status">
        {MOVEMENTS_LOADING}
      </p>
    )
  } else if (status === 'failed') {
    content = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{MOVEMENTS_FAILED}</p>
        <button type="button" className={buttonClass()} onClick={onRetry}>
          Tentar de novo
        </button>
      </div>
    )
  } else if (items.length === 0) {
    content = (
      <p className={CATALOG_MESSAGE_CLASS}>{page > 1 ? MOVEMENTS_NO_OLDER : MOVEMENTS_EMPTY}</p>
    )
  } else {
    content = (
      <table className={TABLE_CLASS} aria-labelledby="material-movimentos-titulo">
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
          {items.map((item) => {
            const equivalent = baseEquivalent(item)
            return (
              <tr key={item.id} className={TABLE_ROW_CLASS}>
                <td data-label="Data" className={TABLE_CELL_CLASS}>
                  {formatOccurredAt(item.occurredAt)}
                </td>
                <td data-label="Tipo" className={TABLE_CELL_CLASS}>
                  {movementTypeLabel(item.type)}
                </td>
                <td
                  data-label="Quantidade"
                  className={`${TABLE_CELL_CLASS} ${MOVEMENT_DELTA_CLASS}`}
                >
                  <span>{formatMovementQuantity(item.inputQuantity, item.inputUnit)}</span>
                  {equivalent && (
                    <span className="block text-xs text-ink-soft sm:text-right">{equivalent}</span>
                  )}
                </td>
                <td data-label="Motivo" className={TABLE_CELL_CLASS}>
                  {materialReasonLabel(item.reason)}
                </td>
                <td data-label="Observação" className={`${TABLE_CELL_CLASS} wrap-anywhere`}>
                  {item.note ?? '—'}
                </td>
                <td
                  data-label="Saldo após"
                  className={`${TABLE_CELL_CLASS} ${MOVEMENT_DELTA_CLASS}`}
                >
                  {formatMaterialQuantity(item.balanceAfter, item.baseUnit)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    )
  }

  return (
    <section className="mt-8" aria-labelledby="material-movimentos-titulo">
      <h2 id="material-movimentos-titulo" className={SECTION_TITLE_CLASS}>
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
