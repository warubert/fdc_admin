// Taxas com vigência (mão de obra do centro e de máquina). Sem dependência de React, Redux ou HTTP.

/** Texto decimal `^[0-9]{1,9}(\.[0-9]{1,6})?$` (BRL por hora). */
export type RateValue = string
/** Data civil `AAAA-MM-DD`, sem fuso. */
export type CivilDate = string
export type RateStatus = 'active' | 'cancelled'
export type RateOwnerKind = 'work_center' | 'machine'

export interface RateOwner {
  readonly kind: RateOwnerKind
  readonly id: string
}

export interface LaborRate {
  readonly ownerKind: 'work_center'
  readonly id: string
  readonly workCenterId: string
  readonly hourlyRate: RateValue
  readonly effectiveFrom: CivilDate
  readonly status: RateStatus
  readonly createdAt: string
  /** Instante do cancelamento; `null` enquanto ativa. */
  readonly cancelledAt: string | null
}

export interface MachineRate {
  readonly ownerKind: 'machine'
  readonly id: string
  readonly machineId: string
  readonly depreciationPerHour: RateValue
  readonly energyPerHour: RateValue
  readonly maintenancePerHour: RateValue
  /** Total devolvido pelo servidor: nunca é enviado. */
  readonly hourlyRate: RateValue
  readonly effectiveFrom: CivilDate
  readonly status: RateStatus
  readonly createdAt: string
  readonly cancelledAt: string | null
}

export type Rate = LaborRate | MachineRate

/** `rate: null` = "Sem taxa vigente". */
export interface EffectiveRate {
  readonly date: CivilDate
  readonly rate: Rate | null
}

export interface LaborRateRequest {
  readonly hourlyRate: RateValue
  readonly effectiveFrom: CivilDate
}

/** Sem total: o servidor calcula `hourlyRate`. */
export interface MachineRateRequest {
  readonly depreciationPerHour: RateValue
  readonly energyPerHour: RateValue
  readonly maintenancePerHour: RateValue
  readonly effectiveFrom: CivilDate
}

export type RateRequest = LaborRateRequest | MachineRateRequest
