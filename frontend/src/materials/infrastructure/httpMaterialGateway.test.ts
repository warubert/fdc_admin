import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import { createHttpMaterialGateway } from './httpMaterialGateway'

type Responder = (request: Request) => Response | Promise<Response>

const BASE = 'http://api.test/api/v1/admin/materials'
const ID = '11111111-1111-4111-8111-111111111111'
const errorBody = { error: { code: 'code', message: 'mensagem do servidor' } }

const materialDto = {
  id: ID,
  name: 'Tecido algodão',
  category_id: 'cat-1',
  category_name: 'Tecidos',
  base_unit: 'm',
  status: 'active',
  unit_cost: '24.000000',
  unit_cost_updated_at: '2026-12-20T13:00:00Z',
  photo: null,
}
const conversionDto = { unit_code: 'cm', base_unit: 'm', factor_to_base: '0.010000' }
const detailsDto = {
  material: materialDto,
  conversions: [{ unit_code: 'm', base_unit: 'm', factor_to_base: '1.000000' }, conversionDto],
}
const material = {
  id: ID,
  name: 'Tecido algodão',
  categoryId: 'cat-1',
  categoryName: 'Tecidos',
  baseUnit: 'm',
  status: 'active',
  unitCost: '24.000000',
  unitCostUpdatedAt: '2026-12-20T13:00:00Z',
  photo: null,
}
const details = {
  material,
  conversions: [
    { unitCode: 'm', baseUnit: 'm', factorToBase: '1.000000' },
    { unitCode: 'cm', baseUnit: 'm', factorToBase: '0.010000' },
  ],
}

function setup(responder: Responder) {
  const requests: Request[] = []
  const credentials = createCredentialStore()
  credentials.set('secret-token')
  const fetcher = vi.fn(async (request: Request) => {
    requests.push(request.clone())
    return responder(request)
  }) as unknown as typeof fetch
  const gateway = createHttpMaterialGateway({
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

describe('listUnits', () => {
  it('devolve código e dimensão', async () => {
    const { gateway, requests } = setup(() =>
      Response.json([
        { code: 'm', name: 'Meter', dimension: 'length', factor_to_reference: '1' },
        { code: 'kg', name: 'Kilogram', dimension: 'mass', factor_to_reference: '1000' },
      ]),
    )
    expect(await gateway.listUnits()).toEqual({
      ok: true,
      value: [
        { code: 'm', dimension: 'length' },
        { code: 'kg', dimension: 'mass' },
      ],
    })
    expect(requests[0].url).toBe(`${BASE}/units`)
  })

  it('código ou dimensão desconhecidos viram unexpected', async () => {
    expect(
      await setup(() => Response.json([{ code: 'mm', dimension: 'length' }])).gateway.listUnits(),
    ).toEqual(unexpected)
    expect(
      await setup(() => Response.json([{ code: 'm', dimension: 'area' }])).gateway.listUnits(),
    ).toEqual(unexpected)
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [503, 'unavailable'],
    [422, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    expect(await setup(status(code)).gateway.listUnits()).toEqual({ ok: false, error: { kind } })
  })
})

describe('list', () => {
  it('omite status quando é null', async () => {
    const { gateway, requests } = setup(() => Response.json([materialDto]))
    expect(await gateway.list({ limit: 25, offset: 0, status: null })).toEqual({
      ok: true,
      value: [material],
    })
    expect(requests[0].url).toBe(`${BASE}?limit=25&offset=0`)
  })

  it('envia o estado quando informado', async () => {
    const { gateway, requests } = setup(() => Response.json([]))
    await gateway.list({ limit: 25, offset: 25, status: 'inactive' })
    expect(requests[0].url).toBe(`${BASE}?limit=25&offset=25&status=inactive`)
  })

  it.each([
    [{ ...materialDto, base_unit: 'mm' }],
    [{ ...materialDto, status: 'archived' }],
    [{ ...materialDto, category_name: 3 }],
    [{ ...materialDto, photo: undefined }],
    [{ ...materialDto, photo: { content_type: 'image/png', size_bytes: 0, updated_at: 'x' } }],
  ])('item inválido vira unexpected', async (item) => {
    const { gateway } = setup(() => Response.json([item]))
    expect(await gateway.list({ limit: 1, offset: 0, status: null })).toEqual(unexpected)
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [422, 'validation'],
    [503, 'unavailable'],
    [404, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    const { gateway } = setup(status(code))
    expect(await gateway.list({ limit: 1, offset: 0, status: null })).toEqual({
      ok: false,
      error: { kind },
    })
  })
})

describe('get', () => {
  it('devolve o material com as conversões', async () => {
    const { gateway, requests } = setup(() => Response.json(detailsDto))
    expect(await gateway.get(ID)).toEqual({ ok: true, value: details })
    expect(requests[0].url).toBe(`${BASE}/${ID}`)
  })

  it('traz os metadados da foto', async () => {
    const photo = { content_type: 'image/webp', size_bytes: 10, updated_at: '2026-12-27T12:00:00Z' }
    const dto = { ...detailsDto, material: { ...materialDto, photo } }
    expect(await setup(() => Response.json(dto)).gateway.get(ID)).toEqual({
      ok: true,
      value: {
        ...details,
        material: {
          ...material,
          photo: { contentType: 'image/webp', sizeBytes: 10, updatedAt: '2026-12-27T12:00:00Z' },
        },
      },
    })
  })

  it('sem custo: unit_cost e a data nulos', async () => {
    const dto = {
      ...detailsDto,
      material: { ...materialDto, unit_cost: null, unit_cost_updated_at: null },
    }
    const result = await setup(() => Response.json(dto)).gateway.get(ID)
    expect(result).toMatchObject({
      ok: true,
      value: { material: { unitCost: null, unitCostUpdatedAt: null } },
    })
  })

  it.each([
    ['custo numérico', { unit_cost: 24 }],
    ['custo com vírgula', { unit_cost: '24,00' }],
    ['custo ausente', { unit_cost: undefined }],
    ['data inválida', { unit_cost_updated_at: 'ontem' }],
    ['data ausente', { unit_cost_updated_at: undefined }],
  ])('%s vira unexpected', async (_name, change) => {
    const dto = { ...detailsDto, material: { ...materialDto, ...change } }
    expect(await setup(() => Response.json(dto)).gateway.get(ID)).toEqual(unexpected)
  })

  it('id diferente do pedido vira unexpected', async () => {
    const other = {
      ...detailsDto,
      material: { ...materialDto, id: '22222222-2222-4222-8222-222222222222' },
    }
    expect(await setup(() => Response.json(other)).gateway.get(ID)).toEqual(unexpected)
  })

  it('conversão com base_unit diferente da do material vira unexpected', async () => {
    const bad = { ...detailsDto, conversions: [{ ...conversionDto, base_unit: 'g' }] }
    expect(await setup(() => Response.json(bad)).gateway.get(ID)).toEqual(unexpected)
  })

  it.each(['1,5', '-1', '', '1e3', 'abc'])(
    'fator fora do padrão (%s) vira unexpected',
    async (factor) => {
      const bad = { ...detailsDto, conversions: [{ ...conversionDto, factor_to_base: factor }] }
      expect(await setup(() => Response.json(bad)).gateway.get(ID)).toEqual(unexpected)
    },
  )

  it('fator numérico (não texto) vira unexpected', async () => {
    const bad = { ...detailsDto, conversions: [{ ...conversionDto, factor_to_base: 0.01 }] }
    expect(await setup(() => Response.json(bad)).gateway.get(ID)).toEqual(unexpected)
  })

  it.each([
    [404, 'not_found'],
    [403, 'forbidden'],
    [401, 'unauthorized'],
    [503, 'unavailable'],
    [422, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    expect(await setup(status(code)).gateway.get(ID)).toEqual({ ok: false, error: { kind } })
  })
})

describe('create', () => {
  const input = { name: 'Tecido algodão', categoryId: 'cat-1', baseUnit: 'm' } as const

  it('201 envia name, category_id e base_unit', async () => {
    const { gateway, requests } = setup(() => Response.json(detailsDto, { status: 201 }))
    expect(await gateway.create(input)).toEqual({ ok: true, value: details })
    expect(requests[0].method).toBe('POST')
    expect(await requests[0].json()).toEqual({
      name: 'Tecido algodão',
      category_id: 'cat-1',
      base_unit: 'm',
    })
  })

  it.each([
    [404, 'not_found'],
    [422, 'validation'],
    [403, 'forbidden'],
    [503, 'unavailable'],
    [409, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    expect(await setup(status(code)).gateway.create(input)).toEqual({ ok: false, error: { kind } })
  })

  it('200 não documentado vira unexpected', async () => {
    expect(await setup(() => Response.json(detailsDto)).gateway.create(input)).toEqual(unexpected)
  })
})

describe('update', () => {
  it('200 envia só name e category_id', async () => {
    const { gateway, requests } = setup(() => Response.json(detailsDto))
    expect(await gateway.update(ID, { name: 'Novo', categoryId: 'cat-2' })).toEqual({
      ok: true,
      value: details,
    })
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(`${BASE}/${ID}`)
    expect(await requests[0].json()).toEqual({ name: 'Novo', category_id: 'cat-2' })
  })

  it.each([
    [404, 'not_found'],
    [422, 'validation'],
    [409, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    expect(await setup(status(code)).gateway.update(ID, { name: 'x', categoryId: 'c' })).toEqual({
      ok: false,
      error: { kind },
    })
  })
})

describe('setStatus', () => {
  it('PUT status com { status } e 200 com detalhes', async () => {
    const inactive = { ...detailsDto, material: { ...materialDto, status: 'inactive' } }
    const { gateway, requests } = setup(() => Response.json(inactive))
    const result = await gateway.setStatus(ID, 'inactive')
    expect(result.ok && result.value.material.status).toBe('inactive')
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(`${BASE}/${ID}/status`)
    expect(await requests[0].json()).toEqual({ status: 'inactive' })
  })

  it.each([
    [404, 'not_found'],
    [503, 'unavailable'],
    [422, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    expect(await setup(status(code)).gateway.setStatus(ID, 'active')).toEqual({
      ok: false,
      error: { kind },
    })
  })
})

describe('setUnitCost', () => {
  it('PUT unit-cost com o texto exato e 204', async () => {
    const { gateway, requests } = setup(status(204))
    expect(await gateway.setUnitCost(ID, '12.345678')).toEqual({ ok: true, value: undefined })
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(`${BASE}/${ID}/unit-cost`)
    const text = await requests[0].text()
    expect(JSON.parse(text)).toEqual({ unit_cost: '12.345678' })
    expect(text).toContain('"unit_cost":"12.345678"')
  })

  it('null limpa o custo, sempre com a chave no corpo', async () => {
    const { gateway, requests } = setup(status(204))
    await gateway.setUnitCost(ID, null)
    expect(await requests[0].text()).toBe('{"unit_cost":null}')
  })

  it.each([
    [200, 'unexpected'],
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not_found'],
    [422, 'validation'],
    [503, 'unavailable'],
    [500, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    expect(await setup(status(code)).gateway.setUnitCost(ID, '1')).toEqual({
      ok: false,
      error: { kind },
    })
  })
})

describe('addConversion', () => {
  it('POST com só unit_code e 201 com a conversão', async () => {
    const { gateway, requests } = setup(() => Response.json(conversionDto, { status: 201 }))
    expect(await gateway.addConversion(ID, 'cm')).toEqual({
      ok: true,
      value: { unitCode: 'cm', baseUnit: 'm', factorToBase: '0.010000' },
    })
    expect(requests[0].url).toBe(`${BASE}/${ID}/conversions`)
    expect(await requests[0].json()).toEqual({ unit_code: 'cm' })
  })

  it('conversão inválida vira unexpected', async () => {
    const bad = { ...conversionDto, factor_to_base: '0,01' }
    expect(
      await setup(() => Response.json(bad, { status: 201 })).gateway.addConversion(ID, 'cm'),
    ).toEqual(unexpected)
  })

  it.each([
    [404, 'not_found'],
    [409, 'conflict'],
    [422, 'validation'],
    [403, 'forbidden'],
    [503, 'unavailable'],
    [500, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    expect(await setup(status(code)).gateway.addConversion(ID, 'cm')).toEqual({
      ok: false,
      error: { kind },
    })
  })
})

describe('removeConversion', () => {
  it('DELETE com unit_code no caminho e 204', async () => {
    const { gateway, requests } = setup(status(204))
    expect(await gateway.removeConversion(ID, 'cm')).toEqual({ ok: true, value: undefined })
    expect(requests[0].method).toBe('DELETE')
    expect(requests[0].url).toBe(`${BASE}/${ID}/conversions/cm`)
  })

  it.each([
    [404, 'not_found'],
    [409, 'conflict'],
    [403, 'forbidden'],
    [503, 'unavailable'],
    [422, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    expect(await setup(status(code)).gateway.removeConversion(ID, 'cm')).toEqual({
      ok: false,
      error: { kind },
    })
  })
})
