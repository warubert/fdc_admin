import { describe, expect, it } from 'vitest'
import {
  toActualCost,
  toOrderCostReportPage,
  toVariance,
  toVariantCostReportPage,
} from './actualCostDto'
import {
  ORDER,
  PRODUCT,
  rawActualCost,
  rawComponents,
  rawCostLine,
  rawIssue,
  rawOrderReportRow,
  rawPage,
  rawVariance,
  rawVariantReportRow,
  REFERENCE,
  SOURCE,
  VARIANT,
} from './testing/rawActualCost'

describe('toActualCost', () => {
  it('converte para camelCase preservando textos e nulos', () => {
    const value = toActualCost(
      rawActualCost({ frozen_at: null, unit_cost: null, issues: [rawIssue()] }),
    )
    expect(value).toMatchObject({
      orderId: ORDER,
      orderNumber: 7,
      variantId: VARIANT,
      isProvisional: true,
      isComplete: true,
      goodQuantity: 8,
      scrapQuantity: 1,
      unitCost: null,
      frozenAt: null,
    })
    expect(value?.components.direct_material).toBe('40.000000')
    expect(value?.issues).toEqual([
      {
        code: 'labor_rate_missing',
        sourceId: SOURCE,
        referenceId: REFERENCE,
        workDate: '2026-12-20',
      },
    ])
  })

  it('descarta movement_id, rate_id e campos extras', () => {
    const value = toActualCost(rawActualCost({ segredo: 'x', lines: [rawCostLine({ x: 1 })] }))
    expect(value?.lines[0]).toEqual({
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
    })
    expect(value).not.toHaveProperty('segredo')
  })

  it('aceita a linha só com os campos obrigatórios', () => {
    const value = toActualCost(
      rawActualCost({
        lines: [
          {
            component: 'labor',
            source_kind: 'labor_entry',
            source_id: SOURCE,
            is_rework: true,
            value: null,
          },
        ],
      }),
    )
    expect(value?.lines[0]).toMatchObject({ materialId: null, hours: null, rate: null })
  })

  it.each([
    ['componente desconhecido', { lines: [rawCostLine({ component: 'outro' })] }],
    ['origem desconhecida', { lines: [rawCostLine({ source_kind: 'outro' })] }],
    ['pendência desconhecida', { issues: [rawIssue({ code: 'outro' })] }],
    ['decimal inválido', { lines: [rawCostLine({ value: '1,5' })] }],
    ['decimal numérico', { unit_cost: 10 }],
    ['data inválida', { lines: [rawCostLine({ work_date: '20/12/2026' })] }],
    ['instante inválido', { frozen_at: 'ontem' }],
    ['peças não inteiras', { good_quantity: 1.5 }],
    ['campo obrigatório ausente', { is_complete: undefined }],
    ['total ausente nos componentes', { components: rawComponents({ total: undefined }) }],
    ['linhas que não são lista', { lines: null }],
  ])('%s → null', (_, overrides) => {
    expect(toActualCost(rawActualCost(overrides))).toBeNull()
  })

  it('corpo que não é objeto → null', () => {
    expect(toActualCost('texto')).toBeNull()
  })
})

describe('toVariance', () => {
  it('converte os cinco blocos de componentes', () => {
    const value = toVariance(rawVariance())
    expect(value).toMatchObject({
      orderId: ORDER,
      isProvisional: true,
      goodQuantity: 8,
      plannedSetupMinutes: '15.000000',
      reworkCost: null,
    })
    expect(value?.variance.total).toBe('-1.500000')
    expect(value?.variancePercent.material_loss).toBeNull()
    expect(value?.standardUnit.labor).toBe('30.000000')
  })

  it.each([
    ['bloco ausente', { variance_percent: undefined }],
    ['minutos nulos', { planned_setup_minutes: null }],
    ['padrão sem id', { standard_cost_id: undefined }],
  ])('%s → null', (_, overrides) => {
    expect(toVariance(rawVariance(overrides))).toBeNull()
  })
})

describe('páginas dos relatórios', () => {
  it('converte a página de ordens', () => {
    const page = toOrderCostReportPage(rawPage([rawOrderReportRow()], { total: 120, offset: 50 }))
    expect(page).toMatchObject({ limit: 50, offset: 50, total: 120 })
    expect(page?.items[0]).toEqual({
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
    })
  })

  it('converte a página por variante', () => {
    const page = toVariantCostReportPage(rawPage([rawVariantReportRow()]))
    expect(page?.items[0]).toEqual({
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
    })
  })

  it('standard_total nulo ou total ausente invalida a página', () => {
    expect(toOrderCostReportPage(rawPage([rawOrderReportRow({ standard_total: null })]))).toBeNull()
    expect(toOrderCostReportPage(rawPage([], { total: undefined }))).toBeNull()
    expect(toVariantCostReportPage(rawPage([rawVariantReportRow({ orders: -1 })]))).toBeNull()
  })

  it.each([
    ['sku ausente', { sku: undefined }],
    ['sku nulo', { sku: null }],
    ['produto vazio', { product_id: '' }],
    ['nome do produto ausente', { product_name: undefined }],
  ])('identificação inválida (%s) invalida as duas páginas', (_, overrides) => {
    expect(toOrderCostReportPage(rawPage([rawOrderReportRow(overrides)]))).toBeNull()
    expect(toVariantCostReportPage(rawPage([rawVariantReportRow(overrides)]))).toBeNull()
  })
})
