// Apresentação de quantidades e motivos do estoque de materiais. Só texto (Princípio V).
import { formatDecimalText } from '../../materials/domain/conversion'
import { UNIT_SYMBOLS, type UnitCode } from '../../materials/domain/unit'
import { reasonLabel } from '../../inventory/domain/stockFormat'
import { addDecimalText, formatSignedDecimalText } from './decimalText'
import type { MaterialMovement, MaterialReservation } from './materialStock'

const MINUS = '−'

const PRODUCTION_AND_PURCHASE_LABELS: Record<string, string> = {
  purchase_receipt: 'Recebimento de compra',
  production_consumption: 'Consumo da produção',
  production_loss: 'Perda da produção',
  production_return: 'Devolução da produção',
}

const MANUAL_LABELS = new Set([
  'opening_stock',
  'inventory_count',
  'damage',
  'loss',
  'internal_use',
  'return',
  'other',
])

/** "12,5 m"; valor negativo (disponibilidade) usa "−". */
export function formatMaterialQuantity(text: string, unit: UnitCode): string {
  const negative = text.startsWith('-')
  const body = formatDecimalText(negative ? text.slice(1) : text)
  return `${negative && body !== '0' ? MINUS : ''}${body} ${UNIT_SYMBOLS[unit]}`
}

/** Quantidade do movimento com sinal: "+150 cm", "−2,5 m". */
export function formatMovementQuantity(text: string, unit: UnitCode): string {
  return `${formatSignedDecimalText(text)} ${UNIT_SYMBOLS[unit]}`
}

/** "= +1,5 m" quando o movimento foi informado numa unidade diferente da base. */
export function baseEquivalent(movement: MaterialMovement): string | null {
  if (movement.inputUnit === movement.baseUnit) return null
  return `= ${formatMovementQuantity(movement.quantityDelta, movement.baseUnit)}`
}

/** Motivo do histórico: manuais, compra e produção; valor desconhecido vira "Outro motivo". */
export function materialReasonLabel(reason: string): string {
  if (MANUAL_LABELS.has(reason)) return reasonLabel(reason)
  return PRODUCTION_AND_PURCHASE_LABELS[reason] ?? 'Outro motivo'
}

/** Quantidade ainda reservada: `quantity − consumedQuantity`, exata. */
export function reservationRemaining(
  reservation: Pick<MaterialReservation, 'quantity' | 'consumedQuantity'>,
): string {
  const consumed = reservation.consumedQuantity
  const negated = consumed.startsWith('-') ? consumed.slice(1) : `-${consumed}`
  return addDecimalText(reservation.quantity, negated)
}

export function reservationOriginLabel(kind: string): string {
  return kind === 'production_order' ? 'Ordem de produção' : 'Outra origem'
}
