// Tipos do custo da variante (data-model.md › Domínio `costing`). Decimais são sempre texto;
// só contagens, posições, sequências e números de versão são `number`. O cliente nunca soma nem
// recalcula custos: exibe o que a API devolve.
import type { UnitCode } from '../../materials/domain/unit'

export type EstimateStatus = 'complete' | 'incomplete' | 'no_current_specification'
export type CostItemKind = 'direct_material' | 'packaging'
export type PendencyKind =
  'material_without_cost' | 'labor_rate_missing' | 'machine_rate_missing' | 'overhead_rate_missing'
export type VariantLifecycleStatus = 'active' | 'archived'

export interface AppliedRate {
  readonly rateId: string
  readonly hourlyRate: string
  /** `YYYY-MM-DD` */
  readonly effectiveFrom: string
}

export interface AppliedMachineRate extends AppliedRate {
  readonly depreciationPerHour: string
  readonly energyPerHour: string
  readonly maintenancePerHour: string
}

export interface ItemCostLine {
  readonly position: number
  readonly materialId: string
  readonly kind: CostItemKind
  readonly baseQuantity: string
  readonly baseUnit: UnitCode
  readonly plannedLossPercent: string
  readonly grossQuantity: string
  readonly averageUnitCost: string | null
  readonly cost: string | null
}

export interface OperationCostLine {
  readonly sequence: number
  readonly name: string
  readonly workCenterId: string
  readonly machineId: string | null
  readonly setupMinutes: string
  readonly perUnitMinutes: string
  readonly laborRate: AppliedRate | null
  readonly laborCost: string | null
  readonly machineRate: AppliedMachineRate | null
  readonly machineCost: string | null
}

export interface OverheadLine {
  readonly directLaborMinutes: string
  readonly directLaborHours: string
  readonly rate: AppliedRate | null
  readonly cost: string | null
}

export interface ComponentTotals {
  readonly directMaterial: string | null
  readonly packaging: string | null
  readonly labor: string | null
  readonly machine: string | null
  readonly overhead: string | null
  readonly total: string | null
}

export interface Pendency {
  readonly kind: PendencyKind
  readonly materialId: string | null
  readonly workCenterId: string | null
  readonly machineId: string | null
}

export interface CostEstimate {
  readonly status: EstimateStatus
  readonly referenceDate: string
  readonly specificationVersionId: string | null
  readonly specificationVersionNumber: number | null
  readonly items: ItemCostLine[] | null
  readonly operations: OperationCostLine[] | null
  readonly overhead: OverheadLine | null
  readonly totals: ComponentTotals | null
  readonly pendencies: Pendency[]
}

export interface Margin {
  readonly amount: string | null
  readonly percent: string | null
}

export interface Price {
  readonly amount: string
  readonly currency: 'BRL'
}

/** Resumo do custo padrão; o autor (`created_by_user_id`) é lido mas não exposto. */
export interface StandardCostSummary {
  readonly id: string
  readonly variantId: string
  readonly specificationVersionId: string
  readonly specificationVersionNumber: number
  readonly specificationVersionIsCurrent: boolean
  readonly isCurrent: boolean
  readonly referenceDate: string
  readonly totalCost: string
  readonly createdAt: string
}

export interface StandardCost extends StandardCostSummary {
  readonly items: ItemCostLine[]
  readonly operations: OperationCostLine[]
  readonly overhead: OverheadLine
  readonly totals: ComponentTotals
}

export interface VariantCost {
  readonly variantId: string
  readonly productId: string
  readonly variantStatus: VariantLifecycleStatus
  readonly estimate: CostEstimate
  readonly currentStandardCost: StandardCostSummary | null
  readonly price: Price | null
  readonly estimatedMargin: Margin
  readonly standardMargin: Margin
}

export interface VariantCostRow {
  readonly variantId: string
  readonly sku: string
  readonly variantStatus: VariantLifecycleStatus
  readonly estimateStatus: EstimateStatus
  readonly estimatedCost: string | null
  readonly standardCost: string | null
  readonly price: Price | null
  readonly estimatedMargin: Margin
  readonly standardMargin: Margin
}

export interface ProductCostSummary {
  readonly productId: string
  readonly referenceDate: string
  readonly variants: VariantCostRow[]
  readonly minEstimatedCost: string | null
  readonly maxEstimatedCost: string | null
  readonly minStandardCost: string | null
  readonly maxStandardCost: string | null
  readonly incompleteCount: number
  readonly withoutSpecificationCount: number
  readonly withoutStandardCount: number
  readonly truncated: boolean
}
