import {
  TABLE_ACTIONS_CELL_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_HEADER_NOWRAP_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { buttonClass } from '../../shared/ui/styles'
import { operationActions } from '../domain/orderActions'
import { operationStatusLabel, quantityText } from '../domain/productionFormat'
import type { OperationAction, Order, OrderOperation } from '../domain/productionOrder'
import { PRODUCTION_NUMBER_CLASS } from './productionStyles'

const ACTION_LABELS: Record<OperationAction, string> = {
  start: 'Iniciar',
  pause: 'Pausar',
  resume: 'Retomar',
  complete: 'Concluir',
}

export interface OperationsTableProps {
  order: Order
  workCenterName: (id: string) => string
  machineName: (id: string | null) => string
  /** Mostra a coluna "Ações" (só com `production.manage`). */
  canManage: boolean
  /** Uma transição de ordem ou de operação em curso: botões desabilitados. */
  busy: boolean
  onAction: (operation: OrderOperation, action: OperationAction) => void
}

/** Operações do roteiro da ordem; ações só com a ordem em produção e `production.manage`. */
export function OperationsTable({
  order,
  workCenterName,
  machineName,
  canManage,
  busy,
  onAction,
}: OperationsTableProps) {
  return (
    <table className={TABLE_CLASS} aria-label="Operações">
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          <th scope="col" className={TABLE_HEADER_NOWRAP_CLASS}>
            Sequência
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Operação
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Centro
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Máquina
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Preparação
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Por unidade
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Total planejado (min)
          </th>
          <th scope="col" className={TABLE_HEADER_NOWRAP_CLASS}>
            Estado
          </th>
          {canManage && (
            <th scope="col" className={TABLE_HEADER_NOWRAP_CLASS}>
              Ações
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {order.operations.map((operation) => (
          <tr key={operation.id} className={TABLE_ROW_CLASS}>
            <td data-label="Sequência" className={TABLE_CELL_CLASS}>
              {operation.sequence}
            </td>
            <td data-label="Operação" className={`${TABLE_CELL_CLASS} wrap-anywhere`}>
              {operation.name}
            </td>
            <td data-label="Centro" className={TABLE_CELL_CLASS}>
              {workCenterName(operation.workCenterId)}
            </td>
            <td data-label="Máquina" className={TABLE_CELL_CLASS}>
              {machineName(operation.machineId)}
            </td>
            <td
              data-label="Preparação"
              className={`${TABLE_CELL_CLASS} ${PRODUCTION_NUMBER_CLASS}`}
            >
              {quantityText(operation.setupMinutes)}
            </td>
            <td
              data-label="Por unidade"
              className={`${TABLE_CELL_CLASS} ${PRODUCTION_NUMBER_CLASS}`}
            >
              {quantityText(operation.perUnitMinutes)}
            </td>
            <td
              data-label="Total planejado (min)"
              className={`${TABLE_CELL_CLASS} ${PRODUCTION_NUMBER_CLASS}`}
            >
              {quantityText(operation.plannedMinutes)}
            </td>
            <td data-label="Estado" className={TABLE_CELL_CLASS}>
              {operationStatusLabel(operation.status)}
            </td>
            {canManage && (
              <td data-label="Ações" className={TABLE_ACTIONS_CELL_CLASS}>
                {operationActions(order.status, operation.status).map((action) => (
                  <button
                    key={action}
                    type="button"
                    className={buttonClass({ variant: 'ghost', size: 'sm' })}
                    aria-label={`${ACTION_LABELS[action]} operação ${operation.name}`}
                    disabled={busy}
                    onClick={() => onAction(operation, action)}
                  >
                    {ACTION_LABELS[action]}
                  </button>
                ))}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
