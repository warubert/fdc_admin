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
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import { MOVEMENT_DELTA_CLASS } from '../../inventory/ui/stockStyles'
import { buttonClass } from '../../shared/ui/styles'
import { VALUATION_PAGE_SIZE } from '../application/valuationThunks'
import { entryTypeLabel, type ValuationItemKind } from '../domain/valuation'
import {
  formatEntryQuantity,
  formatSignedMoney,
  formatUnitCostMoney,
  NO_VALUE,
} from '../domain/valuationFormat'
import { formatMoney } from '../../shared/domain/decimalDisplay'
import type { EntriesPage, Loadable } from '../state/valuationsSlice'
import {
  ENTRIES_EMPTY,
  ENTRIES_FAILED,
  ENTRIES_LOADING,
  ENTRIES_NO_OLDER,
  HISTORY_TITLE,
  RETRY,
} from './valuationMessages'

export interface ValuationEntriesTableProps {
  itemKind: ValuationItemKind
  /** Unidade-base do item, quando já conhecida (para a quantidade do material). */
  unit?: string
  entries: Loadable<EntriesPage>
  /** Página pedida; o valor guardado pode ainda ser o da página anterior. */
  page: number
  onNavigate: (page: number) => void
  onRetry: () => void
  titleId: string
}

const nullable = (value: string | null, format: (text: string) => string) =>
  value === null ? NO_VALUE : format(value)

const COLUMNS = [
  'Data',
  'Tipo',
  'Quantidade',
  'Valor',
  'Custo unitário',
  'Valor após',
  'Custo médio após',
  'Motivo',
]

/** Histórico valorizado paginado (contracts/ui-costs.md › Seção "Valorização"). */
export function ValuationEntriesTable({
  itemKind,
  unit,
  entries,
  page,
  onNavigate,
  onRetry,
  titleId,
}: ValuationEntriesTableProps) {
  const current = entries.value?.page === page ? entries.value : null
  const loading =
    entries.status === 'idle' ||
    entries.status === 'loading' ||
    (!current && entries.status !== 'failed')
  const canGoOlder =
    current?.hasNext === true && !isBeyondOffsetLimit(page + 1, VALUATION_PAGE_SIZE)

  let content
  if (entries.status === 'failed' && !current) {
    content = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{ENTRIES_FAILED}</p>
        <button type="button" className={buttonClass()} onClick={onRetry}>
          {RETRY}
        </button>
      </div>
    )
  } else if (!current) {
    content = (
      <p className={CATALOG_MESSAGE_CLASS} role="status">
        {ENTRIES_LOADING}
      </p>
    )
  } else if (current.items.length === 0) {
    content = <p className={CATALOG_MESSAGE_CLASS}>{page > 1 ? ENTRIES_NO_OLDER : ENTRIES_EMPTY}</p>
  } else {
    content = (
      <table className={TABLE_CLASS} aria-labelledby={titleId}>
        <thead className={TABLE_HEAD_CLASS}>
          <tr>
            {COLUMNS.map((label) => (
              <th key={label} scope="col" className={TABLE_HEADER_CLASS}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {current.items.map((entry) => (
            <tr key={entry.id} className={TABLE_ROW_CLASS}>
              <td data-label="Data" className={TABLE_CELL_CLASS}>
                {formatOccurredAt(entry.occurredAt)}
              </td>
              <td data-label="Tipo" className={TABLE_CELL_CLASS}>
                {entryTypeLabel(entry, itemKind)}
              </td>
              <td data-label="Quantidade" className={`${TABLE_CELL_CLASS} ${MOVEMENT_DELTA_CLASS}`}>
                {formatEntryQuantity(itemKind, entry.quantityDelta, unit)}
              </td>
              <td data-label="Valor" className={`${TABLE_CELL_CLASS} ${MOVEMENT_DELTA_CLASS}`}>
                {nullable(entry.valueDelta, formatSignedMoney)}
              </td>
              <td
                data-label="Custo unitário"
                className={`${TABLE_CELL_CLASS} ${MOVEMENT_DELTA_CLASS}`}
              >
                {nullable(entry.unitCost, formatUnitCostMoney)}
              </td>
              <td data-label="Valor após" className={`${TABLE_CELL_CLASS} ${MOVEMENT_DELTA_CLASS}`}>
                {nullable(entry.stockValueAfter, formatMoney)}
              </td>
              <td
                data-label="Custo médio após"
                className={`${TABLE_CELL_CLASS} ${MOVEMENT_DELTA_CLASS}`}
              >
                {nullable(entry.averageUnitCostAfter, formatUnitCostMoney)}
              </td>
              <td data-label="Motivo" className={`${TABLE_CELL_CLASS} wrap-anywhere`}>
                {entry.reason ?? NO_VALUE}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  return (
    <div className="mt-6">
      <h3 id={titleId} className={SECTION_TITLE_CLASS}>
        {HISTORY_TITLE}
      </h3>
      <div className="mt-4" aria-busy={loading || undefined}>
        {content}
      </div>
      {(page > 1 || canGoOlder) && (
        <nav className={PAGINATION_CLASS} aria-label="Páginas do histórico valorizado">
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
    </div>
  )
}
