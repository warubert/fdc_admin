import { describe, expect, it } from 'vitest'
import {
  COSTS_ORDER_REPORT_PATH,
  COSTS_VARIANT_REPORT_PATH,
  orderCostReportHref,
  variantCostReportHref,
} from './costingRoute'

describe('endereços dos relatórios de custo', () => {
  it('omite parâmetros vazios e a página 1', () => {
    expect(orderCostReportHref()).toBe(COSTS_ORDER_REPORT_PATH)
    expect(variantCostReportHref({ variantId: null, page: 1 })).toBe(COSTS_VARIANT_REPORT_PATH)
    expect(COSTS_ORDER_REPORT_PATH).toBe('/custos/relatorios/ordens')
    expect(COSTS_VARIANT_REPORT_PATH).toBe('/custos/relatorios/variantes')
  })

  it('leva período, variante, produto e página', () => {
    const params = { from: '2026-12-01', to: '2026-12-31', variantId: 'v', productId: 'p', page: 2 }
    const query = '?de=2026-12-01&ate=2026-12-31&variante=v&produto=p&pagina=2'
    expect(orderCostReportHref(params)).toBe(`${COSTS_ORDER_REPORT_PATH}${query}`)
    expect(variantCostReportHref(params)).toBe(`${COSTS_VARIANT_REPORT_PATH}${query}`)
  })
})
