import {
  TABLE_ACTION_BUTTON_CLASS,
  TABLE_ACTIONS_CELL_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import { formatDateText } from '../../shared/domain/dateText'
import { formatCost } from '../../shared/domain/decimalDisplay'
import {
  canCancel,
  derivedEnd,
  OVERHEAD_STATE_LABELS,
  overheadRateState,
  type OverheadRate,
} from '../domain/overheadRate'
import { NO_END } from './overheadMessages'

export interface OverheadRateTableProps {
  rates: readonly OverheadRate[]
  hasNext: boolean
  /** Data de referência do servidor (hoje em UTC). */
  today: string
  /** Id da taxa vigente hoje, se houver. */
  effectiveId: string | null
  /** Com permissão de gestão, as taxas futuras trazem "Cancelar taxa". */
  canManage: boolean
  onCancel: (rate: OverheadRate) => void
}

const TITLE_ID = 'historico-overhead-titulo'
const COLUMNS = ['Início', 'Fim', 'Valor por hora', 'Situação', 'Cancelada em'] as const

function endText(end: string): string {
  if (end === 'open') return NO_END
  if (end === 'unknown') return '—'
  return formatDateText(end)
}

/** Histórico da taxa de overhead; em telas estreitas as linhas viram cartões. */
export function OverheadRateTable({
  rates,
  hasNext,
  today,
  effectiveId,
  canManage,
  onCancel,
}: OverheadRateTableProps) {
  return (
    <div className="mt-8">
      <h2 id={TITLE_ID} className="font-display text-base font-bold">
        Histórico de taxas
      </h2>
      <table className={`${TABLE_CLASS} mt-3`} aria-labelledby={TITLE_ID}>
        <thead className={TABLE_HEAD_CLASS}>
          <tr>
            {COLUMNS.map((label) => (
              <th key={label} scope="col" className={TABLE_HEADER_CLASS}>
                {label}
              </th>
            ))}
            {canManage && (
              <th scope="col" className={TABLE_HEADER_CLASS}>
                Ações
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rates.map((rate, index) => (
            <tr key={rate.id} className={TABLE_ROW_CLASS}>
              <td data-label="Início" className={TABLE_CELL_CLASS}>
                {formatDateText(rate.effectiveFrom)}
              </td>
              <td data-label="Fim" className={TABLE_CELL_CLASS}>
                {endText(derivedEnd(rates, index, hasNext))}
              </td>
              <td data-label="Valor por hora" className={`${TABLE_CELL_CLASS} tabular-nums`}>
                R$ {formatCost(rate.hourlyRate)}
              </td>
              <td data-label="Situação" className={TABLE_CELL_CLASS}>
                {OVERHEAD_STATE_LABELS[overheadRateState(rate, effectiveId, today)]}
              </td>
              <td data-label="Cancelada em" className={TABLE_CELL_CLASS}>
                {rate.cancelledAt ? formatOccurredAt(rate.cancelledAt) : '—'}
              </td>
              {canManage && (
                <td data-label="Ações" className={TABLE_ACTIONS_CELL_CLASS}>
                  {canCancel(rate, today) && (
                    <button
                      type="button"
                      className={TABLE_ACTION_BUTTON_CLASS}
                      aria-label={`Cancelar taxa de ${formatDateText(rate.effectiveFrom)}`}
                      onClick={() => onCancel(rate)}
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
    </div>
  )
}
