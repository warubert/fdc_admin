// Rótulos e formatação de produção. Quantidades são texto decimal exato, sem arredondar.
import { formatDecimalText } from '../../materials/domain/conversion'
import { formatDateText } from '../../shared/domain/dateText'
import type {
  MaterialKind,
  OperationStatus,
  OrderStatus,
  ReservationStatus,
} from './productionOrder'
import type { RecordKind } from './productionRecord'

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  draft: 'Rascunho',
  planned: 'Planejada',
  released: 'Liberada',
  in_progress: 'Em produção',
  paused: 'Pausada',
  completed: 'Concluída',
  closed: 'Encerrada',
  cancelled: 'Cancelada',
}
const OPERATION_STATUS_LABELS: Record<OperationStatus, string> = {
  pending: 'Pendente',
  in_progress: 'Em andamento',
  paused: 'Pausada',
  completed: 'Concluída',
}
const MATERIAL_KIND_LABELS: Record<MaterialKind, string> = {
  direct_material: 'Matéria-prima',
  packaging: 'Embalagem',
}
const RESERVATION_LABELS: Record<ReservationStatus, string> = {
  active: 'Ativa',
  released: 'Liberada',
}
const RECORD_KIND_LABELS: Record<RecordKind, string> = {
  consumption: 'Consumo',
  loss: 'Perda',
  labor: 'Mão de obra',
  machine: 'Máquina',
  scrap: 'Refugo',
}

export const orderStatusLabel = (status: OrderStatus) => ORDER_STATUS_LABELS[status]
export const operationStatusLabel = (status: OperationStatus) => OPERATION_STATUS_LABELS[status]
export const materialKindLabel = (kind: MaterialKind) => MATERIAL_KIND_LABELS[kind]
export const reservationStatusLabel = (status: ReservationStatus) => RESERVATION_LABELS[status]
export const recordKindLabel = (kind: RecordKind) => RECORD_KIND_LABELS[kind]
export const kindLabel = recordKindLabel

/** Quantidade ou minutos exatos: milhar com ".", vírgula decimal, sem arredondar. */
export const quantityText = (text: string): string => formatDecimalText(text)

/** Disponível pode ser negativo: mantém o sinal (menos tipográfico). */
export function availabilityText(text: string): string {
  return text.startsWith('-') ? `−${quantityText(text.slice(1))}` : quantityText(text)
}

export const dueDateText = (due: string | null): string =>
  due === null ? 'Sem prazo' : formatDateText(due)
