import { describe, expect, it } from 'vitest'
import {
  orderHref,
  ordersHref,
  outputReportHref,
  PRODUCTION_REPORT_PATH,
  variantOrdersHref,
} from './productionRoute'

describe('endereços de produção', () => {
  it('lista geral com filtros e página', () => {
    expect(ordersHref()).toBe('/producao')
    expect(ordersHref({ page: 1 })).toBe('/producao')
    expect(
      ordersHref({ status: 'planned', dueFrom: '2026-12-01', dueTo: '2026-12-31', page: 3 }),
    ).toBe('/producao?estado=planned&prazoDe=2026-12-01&prazoAte=2026-12-31&pagina=3')
  })

  it('ordem e subpáginas', () => {
    expect(orderHref('o1')).toBe('/producao/o1')
    expect(orderHref('o1', null, 'apontamentos')).toBe('/producao/o1/apontamentos')
    expect(orderHref('o1', null, 'materiais')).toBe('/producao/o1/materiais')
    expect(orderHref('o1', null, 'entregas')).toBe('/producao/o1/entregas')
    expect(orderHref('o1', null, 'custo')).toBe('/producao/o1/custo')
    expect(orderHref('o1', { productId: 'p1', variantId: 'v1' }, 'custo')).toBe(
      '/producao/o1/custo?produto=p1&variante=v1',
    )
  })

  it('preserva produto e variante', () => {
    const variant = { productId: 'p1', variantId: 'v1' }
    expect(orderHref('o1', variant)).toBe('/producao/o1?produto=p1&variante=v1')
    expect(orderHref('o1', variant, 'entregas')).toBe(
      '/producao/o1/entregas?produto=p1&variante=v1',
    )
  })

  it('ordens da variante', () => {
    expect(variantOrdersHref('p1', 'v1')).toBe('/produtos/p1/variantes/v1/producao')
    expect(variantOrdersHref('p1', 'v1', 2)).toBe('/produtos/p1/variantes/v1/producao?pagina=2')
  })

  it('relatório de produção com período, variante, produto e página', () => {
    expect(PRODUCTION_REPORT_PATH).toBe('/producao/relatorio')
    expect(outputReportHref()).toBe('/producao/relatorio')
    expect(
      outputReportHref({
        from: '2026-12-01',
        to: '2026-12-31',
        variantId: 'v1',
        productId: 'p1',
        page: 2,
      }),
    ).toBe('/producao/relatorio?de=2026-12-01&ate=2026-12-31&variante=v1&produto=p1&pagina=2')
  })
})
