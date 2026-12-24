import type { ReactNode } from 'react'
import {
  TABLE_ACTIONS_CELL_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import { formatDateText } from '../../shared/domain/dateText'
import { buttonClass } from '../../shared/ui/styles'
import { quantityText } from '../domain/productionFormat'
import type { Order } from '../domain/productionOrder'
import type { ProductionRecord, RecordKind, Reversal } from '../domain/productionRecord'
import { unitSymbol } from './PlannedMaterialsTable'
import { PRODUCTION_NUMBER_CLASS } from './productionStyles'
import type { useProductionReferences } from './useProductionReferences'

export const HIDDEN_EMPLOYEE = 'Colaborador oculto'
export const UNKNOWN_OPERATION = 'Operação indisponível'

interface Column {
  label: string
  number?: boolean
  cell: (record: ProductionRecord) => ReactNode
}

export interface RecordTableProps {
  kind: RecordKind
  title: string
  records: readonly ProductionRecord[]
  order: Order
  names: ReturnType<typeof useProductionReferences>
  /** Nome do colaborador; `null` sem permissão ou ainda não carregado. */
  employeeName: (id: string) => string | null
  /** "Estornar" por linha não estornada (só com a ordem em produção e `production.manage`). */
  canReverse: boolean
  busy: boolean
  onReverse: (record: ProductionRecord) => void
}

const yesNo = (value: boolean) => (value ? 'Sim' : 'Não')

export const situationText = (reversal: Reversal | null): string =>
  reversal
    ? `Estornado em ${formatOccurredAt(reversal.at)}${reversal.reason ? `: ${reversal.reason}` : ''}`
    : 'Ativo'

/** Rótulo acessível da linha ("consumo Tecido algodão"), sem ids. */
function describe(record: ProductionRecord, props: RecordTableProps): string {
  const operation = (id: string | null) =>
    id === null
      ? 'sem operação'
      : (props.order.operations.find((item) => item.id === id)?.name ?? UNKNOWN_OPERATION)
  switch (record.kind) {
    case 'consumption':
      return `consumo ${props.names.materialName(record.materialId)}`
    case 'loss':
      return `perda ${props.names.materialName(record.materialId)}`
    case 'labor':
      return `mão de obra ${operation(record.operationId)}`
    case 'machine':
      return `máquina ${operation(record.operationId)}`
    case 'scrap':
      return `refugo ${operation(record.operationId)}`
  }
}

function columns(props: RecordTableProps): Column[] {
  const { names, order, employeeName } = props
  const operationName = (id: string | null) =>
    id === null
      ? 'Sem operação'
      : (order.operations.find((item) => item.id === id)?.name ?? UNKNOWN_OPERATION)
  const baseUnitOf = (materialId: string) =>
    order.materials.find((item) => item.materialId === materialId)?.baseUnit
  const withUnit = (text: string, unit: string | undefined) => (
    <>
      {quantityText(text)}
      {unit !== undefined && (
        <>
          {' '}
          <span>{unitSymbol(unit)}</span>
        </>
      )}
    </>
  )
  const when: Column = {
    label: 'Registrado em',
    cell: (record) => formatOccurredAt(record.recordedAt),
  }
  const situation: Column = { label: 'Situação', cell: (record) => situationText(record.reversal) }
  // A API só informa se havia taxa vigente, não o valor (PB-003 da etapa 15).
  const rate = (hasRate: boolean) => (hasRate ? 'Com taxa vigente' : 'Sem taxa vigente')

  switch (props.kind) {
    case 'consumption':
      return [
        {
          label: 'Material',
          cell: (r) => r.kind === 'consumption' && names.materialName(r.materialId),
        },
        {
          label: 'Quantidade',
          number: true,
          cell: (r) => r.kind === 'consumption' && withUnit(r.quantity, r.unitCode),
        },
        {
          label: 'Na unidade-base',
          number: true,
          cell: (r) =>
            r.kind === 'consumption' && withUnit(r.baseQuantity, baseUnitOf(r.materialId)),
        },
        {
          label: 'Da reserva',
          number: true,
          cell: (r) =>
            r.kind === 'consumption' &&
            withUnit(r.fromReservationQuantity, baseUnitOf(r.materialId)),
        },
        {
          label: 'Acima do planejado',
          number: true,
          cell: (r) =>
            r.kind === 'consumption' && withUnit(r.overPlannedQuantity, baseUnitOf(r.materialId)),
        },
        { label: 'Motivo', cell: (r) => (r.kind === 'consumption' ? (r.reason ?? '—') : null) },
        { label: 'Retrabalho', cell: (r) => r.kind === 'consumption' && yesNo(r.isRework) },
        when,
        situation,
      ]
    case 'loss':
      return [
        { label: 'Material', cell: (r) => r.kind === 'loss' && names.materialName(r.materialId) },
        {
          label: 'Quantidade',
          number: true,
          cell: (r) => r.kind === 'loss' && withUnit(r.quantity, r.unitCode),
        },
        {
          label: 'Na unidade-base',
          number: true,
          cell: (r) => r.kind === 'loss' && withUnit(r.baseQuantity, baseUnitOf(r.materialId)),
        },
        { label: 'Motivo', cell: (r) => r.kind === 'loss' && r.reason },
        when,
        situation,
      ]
    case 'labor':
      return [
        { label: 'Operação', cell: (r) => r.kind === 'labor' && operationName(r.operationId) },
        {
          label: 'Colaborador',
          cell: (r) => r.kind === 'labor' && (employeeName(r.employeeId) ?? HIDDEN_EMPLOYEE),
        },
        { label: 'Horas', number: true, cell: (r) => r.kind === 'labor' && quantityText(r.hours) },
        { label: 'Data', cell: (r) => r.kind === 'labor' && formatDateText(r.workDate) },
        { label: 'Retrabalho', cell: (r) => r.kind === 'labor' && yesNo(r.isRework) },
        { label: 'Taxa', cell: (r) => r.kind === 'labor' && rate(r.hasRate) },
        when,
        situation,
      ]
    case 'machine':
      return [
        { label: 'Operação', cell: (r) => r.kind === 'machine' && operationName(r.operationId) },
        { label: 'Máquina', cell: (r) => r.kind === 'machine' && names.machineName(r.machineId) },
        {
          label: 'Horas',
          number: true,
          cell: (r) => r.kind === 'machine' && quantityText(r.hours),
        },
        { label: 'Data', cell: (r) => r.kind === 'machine' && formatDateText(r.workDate) },
        { label: 'Retrabalho', cell: (r) => r.kind === 'machine' && yesNo(r.isRework) },
        { label: 'Taxa', cell: (r) => r.kind === 'machine' && rate(r.hasRate) },
        when,
        situation,
      ]
    case 'scrap':
      return [
        { label: 'Operação', cell: (r) => r.kind === 'scrap' && operationName(r.operationId) },
        { label: 'Peças', number: true, cell: (r) => r.kind === 'scrap' && r.quantity },
        { label: 'Motivo', cell: (r) => r.kind === 'scrap' && r.reason },
        when,
        situation,
      ]
  }
}

/** Tabela de apontamentos de um tipo; nunca mostra custo nem ids. */
export function RecordTable(props: RecordTableProps) {
  const cols = columns(props)
  return (
    <table className={TABLE_CLASS} aria-label={props.title}>
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          {cols.map((column) => (
            <th key={column.label} scope="col" className={TABLE_HEADER_CLASS}>
              {column.label}
            </th>
          ))}
          {props.canReverse && (
            <th scope="col" className={TABLE_HEADER_CLASS}>
              Ações
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {props.records.map((record) => (
          <tr key={record.id} className={TABLE_ROW_CLASS}>
            {cols.map((column) => (
              <td
                key={column.label}
                data-label={column.label}
                className={`${TABLE_CELL_CLASS} ${column.number ? PRODUCTION_NUMBER_CLASS : ''}`}
              >
                {column.cell(record)}
              </td>
            ))}
            {props.canReverse && (
              <td data-label="Ações" className={TABLE_ACTIONS_CELL_CLASS}>
                {record.reversal === null && (
                  <button
                    type="button"
                    className={buttonClass({ variant: 'ghost', size: 'sm' })}
                    aria-label={`Estornar ${describe(record, props)}`}
                    disabled={props.busy}
                    onClick={() => props.onReverse(record)}
                  >
                    Estornar
                  </button>
                )}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
