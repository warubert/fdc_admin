import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import { createHttpVariantCostGateway } from './httpVariantCostGateway'

const VARIANT_ID = '8d0e7c4a-1b2f-4c3d-9e8f-0a1b2c3d4e5f'
const URL = `http://api.test/api/v1/admin/catalog/variants/${VARIANT_ID}/costs`
const errorBody = { error: { code: 'code', message: 'mensagem do servidor' } }

const lineDto = {
  material_id: 'm1',
  material_name: 'Tecido',
  base_unit: 'm',
  quantity: '1.5',
  unit_cost: '20.000000',
  cost: '30.00',
}
const costsDto = {
  variant_id: VARIANT_ID,
  currency: 'BRL',
  materials: [lineDto],
  labor_cost: '12.00',
  machine_cost: '3.20',
  loss_percent: '10.00',
  materials_cost: '30.00',
  loss_cost: '3.00',
  total_cost: '48.20',
  effective_price: '89.90',
  margin: '41.70',
  margin_percent: '46.38',
  materials_without_cost: [],
}

function setup(responder: (request: Request) => Response) {
  const requests: Request[] = []
  const credentials = createCredentialStore()
  credentials.set('secret-token')
  const fetcher = vi.fn(async (request: Request) => {
    requests.push(request.clone())
    return responder(request)
  }) as unknown as typeof fetch
  const gateway = createHttpVariantCostGateway({
    baseUrl: 'http://api.test/',
    credentials,
    onUnauthorized: vi.fn(async () => false),
    fetch: fetcher,
  })
  return { gateway, requests }
}

const status = (code: number) => () =>
  code === 204 ? new Response(null, { status: 204 }) : Response.json(errorBody, { status: code })
const unexpected = { ok: false, error: { kind: 'unexpected' } }

let consoleSpies: ReturnType<typeof vi.spyOn>[] = []
beforeEach(() => {
  consoleSpies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation(() => {}),
  )
})
afterEach(() => {
  for (const spy of consoleSpies) {
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  }
})

describe('get', () => {
  it('traduz a ficha e os valores calculados, sem alterar os textos', async () => {
    const { gateway, requests } = setup(() => Response.json(costsDto))
    expect(await gateway.get(VARIANT_ID)).toEqual({
      ok: true,
      value: {
        variantId: VARIANT_ID,
        lines: [
          {
            materialId: 'm1',
            materialName: 'Tecido',
            baseUnit: 'm',
            quantity: '1.5',
            unitCost: '20.000000',
            cost: '30.00',
          },
        ],
        laborCost: '12.00',
        machineCost: '3.20',
        lossPercent: '10.00',
        materialsCost: '30.00',
        lossCost: '3.00',
        totalCost: '48.20',
        effectivePrice: '89.90',
        margin: '41.70',
        marginPercent: '46.38',
        materialsWithoutCost: [],
      },
    })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(URL)
  })

  it('material sem custo: linha e totais nulos, margem negativa aceita', async () => {
    const dto = {
      ...costsDto,
      materials: [
        { ...lineDto, material_name: null, base_unit: null, unit_cost: null, cost: null },
      ],
      materials_cost: null,
      loss_cost: null,
      total_cost: null,
      margin: null,
      margin_percent: null,
      effective_price: null,
      materials_without_cost: ['m1'],
    }
    const result = await setup(() => Response.json(dto)).gateway.get(VARIANT_ID)
    expect(result).toMatchObject({
      ok: true,
      value: {
        lines: [{ materialName: null, unitCost: null, cost: null }],
        totalCost: null,
        materialsWithoutCost: ['m1'],
      },
    })
    const negative = { ...costsDto, margin: '-5.30', margin_percent: '-5.90' }
    expect(await setup(() => Response.json(negative)).gateway.get(VARIANT_ID)).toMatchObject({
      ok: true,
      value: { margin: '-5.30', marginPercent: '-5.90' },
    })
  })

  it.each([
    ['variante diferente', { variant_id: 'outra' }],
    ['custo numérico', { total_cost: 48.2 }],
    ['margem com vírgula', { margin: '41,70' }],
    ['perda ausente', { loss_percent: undefined }],
    ['lista de sem custo inválida', { materials_without_cost: [1] }],
    ['linha inválida', { materials: [{ ...lineDto, quantity: 1.5 }] }],
    ['moeda diferente', { currency: 'USD' }],
  ])('%s vira unexpected', async (_name, change) => {
    const dto = { ...costsDto, ...change }
    expect(await setup(() => Response.json(dto)).gateway.get(VARIANT_ID)).toEqual(unexpected)
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not_found'],
    [503, 'unavailable'],
    [500, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    expect(await setup(status(code)).gateway.get(VARIANT_ID)).toEqual({
      ok: false,
      error: { kind },
    })
  })
})

describe('save', () => {
  it('PUT com todos os campos como texto, na ordem, e 204', async () => {
    const { gateway, requests } = setup(status(204))
    const result = await gateway.save(VARIANT_ID, {
      materials: [
        { materialId: 'm2', quantity: '4' },
        { materialId: 'm1', quantity: '1.5' },
      ],
      laborCost: '12.00',
      machineCost: '0',
      lossPercent: '10',
    })
    expect(result).toEqual({ ok: true, value: undefined })
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(URL)
    expect(await requests[0].json()).toEqual({
      materials: [
        { material_id: 'm2', quantity: '4' },
        { material_id: 'm1', quantity: '1.5' },
      ],
      labor_cost: '12.00',
      machine_cost: '0',
      loss_percent: '10',
    })
  })

  it.each([
    [200, 'unexpected'],
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not_found'],
    [422, 'validation'],
    [503, 'unavailable'],
  ])('mapeia %i', async (code, kind) => {
    const input = { materials: [], laborCost: '0', machineCost: '0', lossPercent: '0' }
    expect(await setup(status(code)).gateway.save(VARIANT_ID, input)).toEqual({
      ok: false,
      error: { kind },
    })
  })
})
