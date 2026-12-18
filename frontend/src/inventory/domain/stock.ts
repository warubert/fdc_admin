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

/** Motivos que o histórico pode mostrar: os manuais e os registrados pela produção. */
export type RecordedReason = ManualReason | 'production_output' | 'production_output_reversal'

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
}

/** Texto decimal `^\d+(\.\d{1,6})?$`; nunca convertido para número. */
export type UnitCost = string

/** Pedido já validado e normalizado. */
export interface MovementRequest {
  readonly type: MovementType
  readonly quantity: number
  readonly reason: ManualReason
  readonly note: string | null
  readonly unitCost: UnitCost | null
}
