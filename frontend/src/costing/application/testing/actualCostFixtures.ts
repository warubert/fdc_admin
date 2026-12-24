// Apenas para testes: fixtures de domínio do custo real e dos relatórios.
import type { ActualCost, ActualCostLine, CostComponents, Variance } from '../../domain/actualCost'
import type { OrderCostReportRow, VariantCostReportRow } from '../../domain/costReports'
import type { ReportPage } from '../../../shared/domain/reportPagination'
import {
  ORDER,
  PRODUCT,
  REFERENCE,
  SOURCE,
  STANDARD,
  VARIANT,
} from '../../infrastructure/testing/rawActualCost'

export {
  ORDER,
  OTHER_ORDER,
  PRODUCT,
  REFERENCE,
  STANDARD,
  VARIANT,
} from '../../infrastructure/testing/rawActualCost'

export const components = (overrides: Partial<CostComponents> = {}): CostComponents => ({
  direct_material: '40.000000',
  packaging: '5.000000',
  material_loss: '0.000000',
  labor: '30.000000',
  machine: '2.500000',
  overhead: '9.587500',
  total: '87.087500',
  ...overrides,
})

export const costLine = (overrides: Partial<ActualCostLine> = {}): ActualCostLine => ({
  component: 'direct_material',
  sourceKind: 'material_consumption',
  sourceId: SOURCE,
  isRework: false,
  value: '40.000000',
  materialId: REFERENCE,
  baseQuantity: '1.500000',
  overPlannedQuantity: null,
  employeeId: null,
  machineId: null,
  hours: null,
  workDate: '2026-12-20',
  rate: '26.666667',
  ...overrides,
})

export const actualCost = (overrides: Partial<ActualCost> = {}): ActualCost => ({
  orderId: ORDER,
  orderNumber: 7,
  variantId: VARIANT,
  status: 'in_progress',
  isProvisional: true,
  isComplete: true,
  goodQuantity: 8,
  scrapQuantity: 1,
  components: components(),
  unitCost: '10.885938',
  reworkCost: '1.250000',
  frozenAt: null,
  lines: [costLine()],
  issues: [],
  ...overrides,
})

export const variance = (overrides: Partial<Variance> = {}): Variance => ({
  orderId: ORDER,
  standardCostId: STANDARD,
  isProvisional: true,
  goodQuantity: 8,
  standardUnit: components({ total: '10.000000' }),
  standard: components({ material_loss: '0.000000', total: '80.000000' }),
  actual: components(),
  variance: components({ labor: '-1.500000', material_loss: '0.000000', total: '7.087500' }),
  variancePercent: components({
    direct_material: '1.23',
    packaging: '0.00',
    material_loss: null,
    labor: '-4.76',
    machine: '0.00',
    overhead: '0.00',
    total: '8.86',
  }),
  plannedSetupMinutes: '15.000000',
  reworkCost: '1.250000',
  ...overrides,
})

export const orderReportRow = (
  overrides: Partial<OrderCostReportRow> = {},
): OrderCostReportRow => ({
  orderId: ORDER,
  orderNumber: 7,
  variantId: VARIANT,
  sku: 'CAM-P-AZUL',
  productId: PRODUCT,
  productName: 'Camiseta básica',
  closedAt: '2026-12-20T15:00:00Z',
  goodQuantity: 8,
  scrapQuantity: 1,
  isComplete: true,
  actualTotal: '87.087500',
  unitCost: '10.885938',
  standardTotal: '80.000000',
  varianceTotal: '7.087500',
  ...overrides,
})

export const variantReportRow = (
  overrides: Partial<VariantCostReportRow> = {},
): VariantCostReportRow => ({
  variantId: VARIANT,
  sku: 'CAM-P-AZUL',
  productId: PRODUCT,
  productName: 'Camiseta básica',
  orders: 3,
  incompleteOrders: 1,
  goodQuantity: 20,
  actualTotal: '200.000000',
  averageUnitCost: '10.000000',
  currentStandardUnitCost: null,
  varianceTotal: '-4.000000',
  ...overrides,
})

export const reportPage = <T>(
  items: T[],
  overrides: Partial<ReportPage<T>> = {},
): ReportPage<T> => ({
  items,
  limit: 50,
  offset: 0,
  total: items.length,
  ...overrides,
})
