// Apontamentos, entregas e uso de materiais (data-model.md). O estorno guarda só o instante e o
// motivo; ids de usuário e de movimento são descartados.
export const RECORD_KINDS = ['consumption', 'loss', 'labor', 'machine', 'scrap'] as const
export type RecordKind = (typeof RECORD_KINDS)[number]

/** Segmento do caminho da API por tipo de apontamento. */
export const RECORD_PATHS: Record<RecordKind, string> = {
  consumption: 'material-consumptions',
  loss: 'material-losses',
  labor: 'labor-entries',
  machine: 'machine-entries',
  scrap: 'scrap-entries',
}

export interface Reversal {
  readonly at: string
  readonly reason: string | null
}

interface RecordBase {
  readonly id: string
  readonly recordedAt: string
  readonly reversal: Reversal | null
}

export interface MaterialConsumption extends RecordBase {
  readonly kind: 'consumption'
  readonly materialId: string
  readonly quantity: string
  readonly unitCode: string
  readonly baseQuantity: string
  readonly fromReservationQuantity: string
  readonly overPlannedQuantity: string
  readonly reason: string | null
  readonly isRework: boolean
}

export interface MaterialLoss extends RecordBase {
  readonly kind: 'loss'
  readonly materialId: string
  readonly quantity: string
  readonly unitCode: string
  readonly baseQuantity: string
  readonly reason: string
}

export interface LaborEntry extends RecordBase {
  readonly kind: 'labor'
  readonly operationId: string
  readonly employeeId: string
  readonly workCenterId: string
  readonly hours: string
  readonly workDate: string
  readonly isRework: boolean
  readonly hasRate: boolean
}

export interface MachineEntry extends RecordBase {
  readonly kind: 'machine'
  readonly operationId: string
  readonly machineId: string
  readonly workCenterId: string
  readonly hours: string
  readonly workDate: string
  readonly isRework: boolean
  readonly hasRate: boolean
}

export interface ScrapEntry extends RecordBase {
  readonly kind: 'scrap'
  readonly operationId: string | null
  readonly quantity: number
  readonly reason: string
}

export type ProductionRecord =
  MaterialConsumption | MaterialLoss | LaborEntry | MachineEntry | ScrapEntry

export interface ProductionOutput {
  readonly id: string
  readonly quantity: number
  readonly recordedAt: string
  readonly reversal: Reversal | null
}

export interface MaterialUsageLine {
  readonly materialId: string
  readonly inSnapshot: boolean
  readonly baseUnitCode: string
  readonly requiredQuantity: string
  readonly reservedQuantity: string
  readonly consumedFromReservation: string
  readonly remainingReserved: string
  readonly overPlannedConsumed: string
  readonly lostQuantity: string
}

/** Pedidos de apontamento já normalizados (opcionais vazios omitidos). */
export interface ConsumptionRequest {
  readonly materialId: string
  readonly quantity: string
  readonly unitCode: string
  readonly reason?: string
  readonly isRework: boolean
}
export interface LossRequest {
  readonly materialId: string
  readonly quantity: string
  readonly unitCode: string
  readonly reason: string
}
export interface LaborRequest {
  readonly operationId: string
  readonly employeeId: string
  readonly hours: string
  readonly workDate: string
  readonly isRework: boolean
}
export interface MachineRequest {
  readonly operationId: string
  readonly machineId: string
  readonly hours: string
  readonly workDate: string
  readonly isRework: boolean
}
export interface ScrapRequest {
  readonly quantity: number
  readonly reason: string
  readonly operationId?: string
}

export interface RecordRequestByKind {
  consumption: ConsumptionRequest
  loss: LossRequest
  labor: LaborRequest
  machine: MachineRequest
  scrap: ScrapRequest
}
export type RecordRequest = RecordRequestByKind[RecordKind]
