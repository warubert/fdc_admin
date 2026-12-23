// Tipos de domínio da ordem de produção (data-model.md). Quantidades de material e minutos são
// texto decimal exato; peças são inteiros. Ids de usuário nunca chegam aqui.
export const ORDER_STATUSES = [
  'draft',
  'planned',
  'released',
  'in_progress',
  'paused',
  'completed',
  'closed',
  'cancelled',
] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const OPERATION_STATUSES = ['pending', 'in_progress', 'paused', 'completed'] as const
export type OperationStatus = (typeof OPERATION_STATUSES)[number]

export type MaterialKind = 'direct_material' | 'packaging'
export type ReservationStatus = 'active' | 'released'

/** Data civil `AAAA-MM-DD`. */
export type CivilDate = string

export interface OrderSummary {
  readonly id: string
  readonly number: number
  readonly variantId: string
  readonly quantity: number
  readonly dueDate: CivilDate | null
  readonly status: OrderStatus
  readonly specificationVersionId: string
  readonly specificationVersionNumber: number
  readonly createdAt: string
}

export interface PlannedMaterial {
  readonly position: number
  readonly materialId: string
  readonly kind: MaterialKind
  readonly baseQuantity: string
  readonly baseUnit: string
  readonly plannedLossPercent: string
  readonly requiredQuantity: string
}

export interface OrderOperation {
  readonly id: string
  readonly sequence: number
  readonly name: string
  readonly workCenterId: string
  readonly machineId: string | null
  readonly setupMinutes: string
  readonly perUnitMinutes: string
  readonly plannedMinutes: string
  readonly status: OperationStatus
  readonly startedAt: string | null
  readonly completedAt: string | null
  readonly statusChangedAt: string | null
}

export interface Reservation {
  readonly id: string
  readonly materialId: string
  readonly quantity: string
  readonly consumedQuantity: string
  readonly status: ReservationStatus
  readonly createdAt: string
  readonly releasedAt: string | null
}

export interface OrderPause {
  readonly pausedAt: string
  readonly reason: string
  readonly resumedAt: string | null
}

export interface Order extends OrderSummary {
  readonly note: string | null
  readonly revision: number
  readonly hasStandardCost: boolean
  readonly materials: readonly PlannedMaterial[]
  readonly operations: readonly OrderOperation[]
  readonly reservations: readonly Reservation[]
  readonly plannedAt: string | null
  readonly releasedAt: string | null
  readonly cancelled: { readonly at: string; readonly reason: string } | null
  readonly startedAt: string | null
  readonly pauses: readonly OrderPause[]
  readonly goodQuantity: number
  readonly scrapQuantity: number
  readonly completedAt: string | null
  readonly completionReason: string | null
  readonly closedAt: string | null
  readonly closingNote: string | null
}

export interface AvailabilityLine {
  readonly materialId: string
  readonly requiredQuantity: string
  readonly onHand: string
  readonly reservedByOthers: string
  readonly reservedForOrder: string
  /** Pode ser negativo. */
  readonly availableForOrder: string
  readonly shortage: string
}

export interface OrderAvailability {
  readonly releasable: boolean
  readonly materials: readonly AvailabilityLine[]
}

export interface OrderListQuery {
  readonly status: OrderStatus | null
  readonly variantId: string | null
  readonly dueFrom: CivilDate | null
  readonly dueTo: CivilDate | null
  readonly limit: number
  readonly offset: number
}

export interface CreateOrderRequest {
  readonly variantId: string
  readonly quantity: number
  readonly dueDate: CivilDate | null
  readonly note: string | null
}

export interface UpdateOrderRequest {
  readonly revision: number
  readonly quantity: number
  readonly dueDate: CivilDate | null
  readonly note: string | null
}

export type OperationAction = 'start' | 'pause' | 'resume' | 'complete'
