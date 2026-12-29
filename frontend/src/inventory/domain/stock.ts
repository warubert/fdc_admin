// Estoque de variante. Sem dependência de React, Next, Redux ou HTTP.

export type MovementType = 'inbound' | 'outbound' | 'adjustment'

export const MOVEMENT_TYPES: readonly MovementType[] = ['inbound', 'outbound', 'adjustment']

/** Motivos que o painel pode registrar, na ordem de exibição. */
export const MANUAL_REASONS = [
  'opening_stock',
  'inventory_count',
  'damage',
  'loss',
  'internal_use',
  'return',
  'other',
] as const

export type ManualReason = (typeof MANUAL_REASONS)[number]

/**
 * Motivos que o histórico pode mostrar: os manuais e `sale`, a baixa gravada pela expedição de
 * um pedido (ADR-035), nunca registrada pelo painel.
 */
export type RecordedReason = ManualReason | 'sale'

export const isManualReason = (value: unknown): value is ManualReason =>
  typeof value === 'string' && (MANUAL_REASONS as readonly string[]).includes(value)

/** Saldo inteiro da variante no local único "Principal". */
export interface StockBalance {
  readonly variantId: string
  readonly quantity: number
}

/** Movimento do histórico; `reason` desconhecido é preservado como texto. */
export interface StockMovement {
  readonly id: string
  readonly variantId: string
  readonly type: MovementType
  readonly delta: number
  readonly reason: string
  readonly note: string | null
  readonly balanceAfter: number
  readonly occurredAt: string
  /** Pedido que originou a baixa de venda (`reference` do movimento). */
  readonly orderId: string | null
}

/** Pedido já validado de "definir a quantidade" do estoque. */
export interface StockSetRequest {
  /** Saldo desejado: inteiro maior ou igual a zero. */
  readonly quantity: number
  readonly note: string | null
}

/** Resultado de definir a quantidade; `movement` é `null` quando o saldo já era o informado. */
export interface StockSetResult {
  readonly variantId: string
  readonly previousQuantity: number
  readonly quantity: number
  readonly movement: StockMovement | null
  /** Nova tentativa com a mesma chave: o servidor devolveu o resultado original. */
  readonly replayed: boolean
}
