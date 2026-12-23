import { describe, expect, it, vi } from 'vitest'
import {
  conflict,
  errorBody,
  expectNoConsole,
  setupGateway,
  status,
} from '../../resources/infrastructure/testing/gatewayHarness'
import { createHttpVariantCostGateway } from './httpVariantCostGateway'
import {
  PRODUCT,
  productSummaryDto,
  standardCostDto,
  standardSummaryDto,
  STANDARD,
  VARIANT,
  variantCostDto,
} from './testing/costingDtos'

expectNoConsole()

const BASE = 'http://api.test/api/v1/admin/costing'
const unexpectedError = { ok: false, error: { kind: 'unexpected' } }

const setup = (
  responder: Parameters<typeof setupGateway>[1],
  onUnauthorized?: () => Promise<boolean>,
) =>
  setupGateway(
    createHttpVariantCostGateway,
    responder,
    onUnauthorized ? vi.fn(onUnauthorized) : undefined,
  )

type Gateway = ReturnType<typeof createHttpVariantCostGateway>
const CALLS: Record<string, (gateway: Gateway) => Promise<unknown>> = {
  getVariantCost: (g) => g.getVariantCost(VARIANT),
  listStandardCosts: (g) => g.listStandardCosts(VARIANT, { limit: 25, offset: 0 }),
  fixStandardCost: (g) => g.fixStandardCost(VARIANT, 'chave-1'),
  getStandardCost: (g) => g.getStandardCost(STANDARD),
  getProductCostSummary: (g) => g.getProductCostSummary(PRODUCT),
}

describe('consultas', () => {
  it('getVariantCost converte e usa o caminho certo', async () => {
    const { gateway, requests } = setup(() => Response.json(variantCostDto))
    const result = await gateway.getVariantCost(VARIANT)
    expect(result).toMatchObject({
      ok: true,
      value: {
        variantId: VARIANT,
        productId: PRODUCT,
        estimate: { status: 'no_current_specification' },
      },
    })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(`${BASE}/variants/${VARIANT}/cost`)
  })

  it('getVariantCost com variant_id divergente vira unexpected', async () => {
    const { gateway } = setup(() => Response.json({ ...variantCostDto, variant_id: PRODUCT }))
    expect(await gateway.getVariantCost(VARIANT)).toEqual(unexpectedError)
  })

  it('getVariantCost com decimal inválido vira unexpected', async () => {
    const { gateway } = setup(() =>
      Response.json({ ...variantCostDto, price: { amount: 'x', currency: 'BRL' } }),
    )
    expect(await gateway.getVariantCost(VARIANT)).toEqual(unexpectedError)
  })

  it('listStandardCosts envia limit e offset e devolve array simples', async () => {
    const { gateway, requests } = setup(() => Response.json([standardSummaryDto]))
    const result = await gateway.listStandardCosts(VARIANT, { limit: 25, offset: 50 })
    expect(result).toMatchObject({ ok: true, value: [{ id: STANDARD, totalCost: '19.100000' }] })
    expect(requests[0].url).toBe(`${BASE}/variants/${VARIANT}/standard-costs?limit=25&offset=50`)
  })

  it('listStandardCosts fora do formato vira unexpected', async () => {
    const { gateway } = setup(() => Response.json({ items: [] }))
    expect(await CALLS.listStandardCosts(gateway)).toEqual(unexpectedError)
    const other = setup(() => Response.json([{ ...standardSummaryDto, variant_id: PRODUCT }]))
    expect(await CALLS.listStandardCosts(other.gateway)).toEqual(unexpectedError)
  })

  it('getStandardCost converte; id diferente vira unexpected', async () => {
    const { gateway, requests } = setup(() => Response.json(standardCostDto))
    expect(await gateway.getStandardCost(STANDARD)).toMatchObject({
      ok: true,
      value: { id: STANDARD, totals: { total: '19.100000' } },
    })
    expect(requests[0].url).toBe(`${BASE}/standard-costs/${STANDARD}`)
    const other = setup(() => Response.json({ ...standardCostDto, id: VARIANT }))
    expect(await other.gateway.getStandardCost(STANDARD)).toEqual(unexpectedError)
  })

  it('getProductCostSummary converte; produto divergente vira unexpected', async () => {
    const { gateway, requests } = setup(() => Response.json(productSummaryDto))
    expect(await gateway.getProductCostSummary(PRODUCT)).toMatchObject({
      ok: true,
      value: { productId: PRODUCT, truncated: false },
    })
    expect(requests[0].url).toBe(`${BASE}/products/${PRODUCT}/cost-summary`)
    const other = setup(() => Response.json({ ...productSummaryDto, product_id: VARIANT }))
    expect(await other.gateway.getProductCostSummary(PRODUCT)).toEqual(unexpectedError)
  })

  it('404 vira not_found; 422 vira validation', async () => {
    expect(await CALLS.getVariantCost(setup(status(404)).gateway)).toEqual({
      ok: false,
      error: { kind: 'not_found' },
    })
    expect(await CALLS.getProductCostSummary(setup(status(422)).gateway)).toEqual({
      ok: false,
      error: { kind: 'validation' },
    })
  })

  it('429 vira unexpected', async () => {
    expect(await CALLS.getStandardCost(setup(status(429)).gateway)).toEqual(unexpectedError)
  })

  it('consultas são repetidas após renovar a sessão (401)', async () => {
    let calls = 0
    const { gateway, requests } = setup(
      () =>
        calls++ === 0 ? Response.json(errorBody, { status: 401 }) : Response.json(variantCostDto),
      async () => true,
    )
    expect(await gateway.getVariantCost(VARIANT)).toMatchObject({ ok: true })
    expect(requests).toHaveLength(2)
  })

  it('repassa o signal nas consultas', async () => {
    const controller = new AbortController()
    const { gateway, requests } = setup(() => Response.json(variantCostDto))
    await gateway.getVariantCost(VARIANT, controller.signal)
    expect(requests[0].signal).toBeDefined()
  })
})

describe('fixStandardCost', () => {
  it('POST sem corpo, com Idempotency-Key, 201', async () => {
    const { gateway, requests } = setup(() => Response.json(standardCostDto, { status: 201 }))
    const result = await gateway.fixStandardCost(VARIANT, 'chave-1')
    expect(result).toMatchObject({ ok: true, value: { id: STANDARD, variantId: VARIANT } })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(`${BASE}/variants/${VARIANT}/standard-costs`)
    expect(requests[0].headers.get('Idempotency-Key')).toBe('chave-1')
    expect(await requests[0].text()).toBe('')
  })

  it('resposta de outra variante vira unexpected', async () => {
    const { gateway } = setup(() =>
      Response.json({ ...standardCostDto, variant_id: PRODUCT }, { status: 201 }),
    )
    expect(await CALLS.fixStandardCost(gateway)).toEqual(unexpectedError)
  })

  it.each([
    'incomplete_estimate',
    'no_current_specification',
    'archived_variant',
    'idempotency_key_reused',
  ])('409 %s vira conflito refinado', async (code) => {
    const { gateway } = setup(conflict(code))
    expect(await CALLS.fixStandardCost(gateway)).toEqual({
      ok: false,
      error: { kind: 'conflict', code },
    })
  })

  it('409 com código de outra operação vira conflito sem código', async () => {
    const { gateway } = setup(conflict('rate_already_effective'))
    expect(await CALLS.fixStandardCost(gateway)).toEqual({
      ok: false,
      error: { kind: 'conflict' },
    })
  })

  it('nunca é repetida, nem após 401', async () => {
    const { gateway, requests } = setup(status(401), async () => true)
    expect(await CALLS.fixStandardCost(gateway)).toEqual({
      ok: false,
      error: { kind: 'unauthorized' },
    })
    expect(requests).toHaveLength(1)
  })
})
