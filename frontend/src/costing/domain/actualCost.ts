// Custo real e variação de uma ordem (data-model.md). Decimais são texto exato: o cliente nunca
// soma, recalcula ou arredonda, e nulo nunca vira zero. Sem React, Redux ou HTTP.
import { formatDateText } from '../../shared/domain/dateText'
import { formatMoney, formatPercent } from '../../shared/domain/decimalDisplay'

/** Ordem fixa de exibição; o total vem depois. */
export const COST_COMPONENTS = [
  'direct_material',
  'packaging',
  'material_loss',
  'labor',
  'machine',
  'overhead',
] as const

export type CostComponent = (typeof COST_COMPONENTS)[number]
export type CostComponents = Record<CostComponent | 'total', string | null>

export const SOURCE_KINDS = [
  'material_consumption',
  'material_loss',
  'labor_entry',
  'machine_entry',
] as const
export type ActualCostSourceKind = (typeof SOURCE_KINDS)[number]

export const ISSUE_CODES = [
  'material_without_cost',
  'labor_rate_missing',
  'machine_rate_missing',
  'overhead_rate_missing',
] as const
export type ActualCostIssueCode = (typeof ISSUE_CODES)[number]

export interface ActualCostLine {
  component: CostComponent
  sourceKind: ActualCostSourceKind
  /** Nunca exibido; chave de lista. */
  sourceId: string
  isRework: boolean
  value: string | null
  materialId: string | null
  baseQuantity: string | null
  overPlannedQuantity: string | null
  employeeId: string | null
  machineId: string | null
  hours: string | null
  workDate: string | null
  rate: string | null
}

export interface ActualCostIssue {
  code: ActualCostIssueCode
  sourceId: string
  /** Material, centro de trabalho ou máquina, conforme o código. */
  referenceId: string | null
  workDate: string | null
}

export interface ActualCost {
  orderId: string
  orderNumber: number
  variantId: string
  status: string
  isProvisional: boolean
  isComplete: boolean
  goodQuantity: number
  scrapQuantity: number
  components: CostComponents
  unitCost: string | null
  reworkCost: string | null
  frozenAt: string | null
  lines: ActualCostLine[]
  issues: ActualCostIssue[]
}

export interface Variance {
  orderId: string
  standardCostId: string
  isProvisional: boolean
  goodQuantity: number
  standardUnit: CostComponents
  standard: CostComponents
  actual: CostComponents
  variance: CostComponents
  variancePercent: CostComponents
  plannedSetupMinutes: string
  reworkCost: string | null
}

const COMPONENT_LABELS: Record<CostComponent | 'total', string> = {
  direct_material: 'Materiais diretos',
  packaging: 'Embalagem',
  material_loss: 'Perdas de material',
  labor: 'Mão de obra',
  machine: 'Máquina',
  overhead: 'Overhead',
  total: 'Total',
}
const SOURCE_LABELS: Record<ActualCostSourceKind, string> = {
  material_consumption: 'Consumo',
  material_loss: 'Perda',
  labor_entry: 'Mão de obra',
  machine_entry: 'Máquina',
}

export const componentLabel = (component: CostComponent | 'total') => COMPONENT_LABELS[component]
export const sourceKindLabel = (kind: ActualCostSourceKind) => SOURCE_LABELS[kind]

const UNAVAILABLE = 'Indisponível'

/** BRL com as casas recebidas; nulo é "Indisponível". */
export const costText = (value: string | null): string =>
  value === null ? UNAVAILABLE : formatMoney(value)

export const isZeroDecimal = (text: string): boolean => /^-?0+(\.0+)?$/.test(text)

/**
 * Percentual da variação. A API devolve nulo quando a variação é indisponível (componente sem
 * custo ou zero peças boas) e quando o padrão é zero; só o segundo caso é "Sem percentual".
 */
export function percentText(
  percent: string | null,
  standard: string | null,
  variance?: string | null,
): string {
  if (percent !== null) return formatPercent(percent)
  if (variance === null) return UNAVAILABLE
  return standard !== null && isZeroDecimal(standard) ? 'Sem percentual' : UNAVAILABLE
}

export const UNKNOWN_MATERIAL = 'Material não identificado'
export const UNKNOWN_WORK_CENTER = 'Centro não identificado'
export const UNKNOWN_MACHINE = 'Máquina não identificada'

/** Nomes conhecidos pelos índices da página; `null` quando desconhecido. */
export interface ReferenceNames {
  materialName: (id: string) => string | null
  workCenterName: (id: string) => string | null
  machineName: (id: string) => string | null
}

export function issueText(issue: ActualCostIssue, names: ReferenceNames): string {
  const id = issue.referenceId
  const named = (find: (value: string) => string | null, unknown: string) =>
    (id === null ? null : find(id)) ?? unknown
  const on = issue.workDate === null ? '' : ` em ${formatDateText(issue.workDate)}`
  switch (issue.code) {
    case 'material_without_cost':
      return `Material sem custo: ${named(names.materialName, UNKNOWN_MATERIAL)}.`
    case 'labor_rate_missing':
      return `Falta taxa de mão de obra no centro ${named(names.workCenterName, UNKNOWN_WORK_CENTER)}${on}.`
    case 'machine_rate_missing':
      return `Falta taxa da máquina ${named(names.machineName, UNKNOWN_MACHINE)}${on}.`
    case 'overhead_rate_missing':
      return `Falta taxa de overhead vigente${on}.`
  }
}
