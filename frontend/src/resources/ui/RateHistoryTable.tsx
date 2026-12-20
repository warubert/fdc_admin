import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  PAGINATION_CLASS,
  TABLE_ACTION_BUTTON_CLASS,
  TABLE_ACTIONS_CELL_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import { buttonClass } from '../../shared/ui/styles'
import { formatCivilDate } from '../domain/civilDate'
import type { MachineRate, Rate, RateOwnerKind } from '../domain/rate'
import type { RateRow } from '../domain/rateTimeline'
import { formatRateBrl, formatRateEnd, rateSituationLabel } from '../domain/resourceFormat'

interface Column {
  readonly label: string
  readonly cell: (rate: Rate) => string
}

/** Colunas do valor por tipo de dono (a máquina acrescenta os componentes). */
const VALUE_COLUMNS: Record<RateOwnerKind, readonly Column[]> = {
  work_center: [{ label: 'Valor por hora', cell: (rate) => formatRateBrl(rate.hourlyRate) }],
  machine: [
    {
      label: 'Depreciação',
      cell: (rate) => formatRateBrl((rate as MachineRate).depreciationPerHour),
    },
    { label: 'Energia', cell: (rate) => formatRateBrl((rate as MachineRate).energyPerHour) },
    {
      label: 'Manutenção',
      cell: (rate) => formatRateBrl((rate as MachineRate).maintenancePerHour),
    },
    { label: 'Total por hora', cell: (rate) => formatRateBrl(rate.hourlyRate) },
  ],
}

export interface RateHistoryTableProps {
  ownerKind: RateOwnerKind
  rows: readonly RateRow[]
  page: number
  pageCount: number
  /** Com permissão de gestão, as taxas futuras trazem "Cancelar taxa". */
  canCancel: boolean
  onCancel: (rate: Rate) => void
  onNavigate: (page: number) => void
}

const TITLE_ID = 'historico-taxas-titulo'

/** Histórico de taxas (25 por página); em telas estreitas as linhas viram cartões. */
export function RateHistoryTable({
  ownerKind,
  rows,
  page,
  pageCount,
  canCancel,
  onCancel,
  onNavigate,
}: RateHistoryTableProps) {
  const valueColumns = VALUE_COLUMNS[ownerKind]
  const labels = [
    ...valueColumns.map((column) => column.label),
    'Início',
    'Fim',
    'Situação',
    'Cancelada em',
  ]
  return (
    <div className="mt-8">
      <h3 id={TITLE_ID} className="font-display text-base font-bold">
        Histórico de taxas
      </h3>
      <table className={`${TABLE_CLASS} mt-3`} aria-labelledby={TITLE_ID}>
        <thead className={TABLE_HEAD_CLASS}>
          <tr>
            {labels.map((label) => (
              <th key={label} scope="col" className={TABLE_HEADER_CLASS}>
                {label}
              </th>
            ))}
            {canCancel && (
              <th scope="col" className={TABLE_HEADER_CLASS}>
                Ações
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.rate.id} className={TABLE_ROW_CLASS}>
              {valueColumns.map((column) => (
                <td key={column.label} data-label={column.label} className={TABLE_CELL_CLASS}>
                  {column.cell(row.rate)}
                </td>
              ))}
              <td data-label="Início" className={TABLE_CELL_CLASS}>
                {formatCivilDate(row.rate.effectiveFrom)}
              </td>
              <td data-label="Fim" className={TABLE_CELL_CLASS}>
                {formatRateEnd(row.endsOn)}
              </td>
              <td data-label="Situação" className={TABLE_CELL_CLASS}>
                {rateSituationLabel(row.situation)}
              </td>
              <td data-label="Cancelada em" className={TABLE_CELL_CLASS}>
                {row.rate.cancelledAt ? formatOccurredAt(row.rate.cancelledAt) : '—'}
              </td>
              {canCancel && (
                <td data-label="Ações" className={TABLE_ACTIONS_CELL_CLASS}>
                  {row.cancellable && (
                    <button
                      type="button"
                      className={TABLE_ACTION_BUTTON_CLASS}
                      aria-label={`Cancelar taxa de ${formatCivilDate(row.rate.effectiveFrom)}`}
                      onClick={() => onCancel(row.rate)}
                    >
                      Cancelar taxa
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {pageCount > 1 && (
        <nav className={PAGINATION_CLASS} aria-label="Páginas do histórico de taxas">
          <button
            type="button"
            className={buttonClass()}
            disabled={page <= 1}
            onClick={() => onNavigate(page - 1)}
          >
            <ChevronLeft size={16} aria-hidden="true" />
            Página anterior
          </button>
          <span className="text-sm text-ink-soft">
            Página {page} de {pageCount}
          </span>
          <button
            type="button"
            className={buttonClass()}
            disabled={page >= pageCount}
            onClick={() => onNavigate(page + 1)}
          >
            Próxima página
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  )
}
