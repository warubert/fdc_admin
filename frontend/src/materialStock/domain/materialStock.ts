// Estoque de material: saldo e movimentos. Quantidades são sempre texto decimal
// exato (Princípio V). Sem dependência de React, Next, Redux ou HTTP.
import type { MovementType, ManualReason } from '../../inventory/domain/stock'
import type { UnitCode } from '../../materials/domain/unit'

export {
  isManualReason,
  MANUAL_REASONS,
  MOVEMENT_TYPES,
  type ManualReason,
  type MovementType,
} from '../../inventory/domain/stock'

/** Saldo do material na unidade-base, no local único "Principal". */
export interface MaterialBalance {
  readonly materialId: string
  /** Texto decimal não negativo, até seis casas. */
  readonly quantity: string
  readonly unit: UnitCode
}

/** Movimento do histórico; `reason` desconhecido é preservado como texto. */
export interface MaterialMovement {
  readonly id: string
  readonly materialId: string
  readonly type: MovementType
  /** Variação com sinal, na unidade-base. */
  readonly quantityDelta: string
  /** Quantidade com sinal, na unidade informada. */
  readonly inputQuantity: string
  readonly inputUnit: UnitCode
  readonly baseUnit: UnitCode
  readonly reason: string
  readonly note: string | null
  readonly balanceAfter: string
  readonly occurredAt: string
}

/** Pedido já validado e normalizado. */
export interface MaterialMovementRequest {
  readonly type: MovementType
  readonly unitCode: UnitCode
  readonly quantity: string
  readonly reason: ManualReason
  readonly note: string | null
}
