import { describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import type { ShippingSettingsInput } from '../domain/shippingSettings'
import { createHttpShippingGateway } from './httpShippingGateway'

const METHOD = {
  code: '1',
  name: 'Padrão',
  fee: { amount: '15.00', currency: 'BRL' },
  free_shipping_min_subtotal: null as unknown,
  transit_min_days: 2,
  transit_max_days: 4,
}
const REGION = {
  name: 'Capital',
  postal_code_start: '01000000',
  postal_code_end: '01999999',
  methods: [METHOD],
}
const SETTINGS = {
  version: 1,
  preparation_days: 2,
  regions: [REGION],
  updated_at: '2026-12-29T02:37:57Z',
  updated_by_user_id: '97533e21-14b4-4ecc-afa0-588fe6305e4b',
}
const INPUT: ShippingSettingsInput = {
  preparation_days: 2,
  regions: [
    {
      name: 'Capital',
      postal_code_start: '01000000',
      postal_code_end: '01999999',
      methods: [
        {
          name: 'Padrão',
          fee: { amount: '15.00', currency: 'BRL' },
          free_shipping_min_subtotal: null,
          transit_min_days: 2,
          transit_max_days: 4,
        },
      ],
    },
  ],
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

function setup(respond: (request: Request) => Response | Promise<Response>) {
  const requests: Request[] = []
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init)
    requests.push(request.clone())
    return respond(request)
  })
  const gateway = createHttpShippingGateway({
    baseUrl: 'http://api.test',
    credentials: createCredentialStore(),
    onUnauthorized: async () => false,
    fetch,
  })
  return { gateway, requests, fetch }
}

const path = (request: Request) => `${request.method} ${new URL(request.url).pathname}`
const withMethod = (overrides: Record<string, unknown>) => ({
  ...SETTINGS,
  regions: [{ ...REGION, methods: [{ ...METHOD, ...overrides }] }],
})

describe('getSettings', () => {
  it('converte a configuração', async () => {
    const { gateway, requests } = setup(() =>
      json(200, withMethod({ free_shipping_min_subtotal: { amount: '199.90', currency: 'BRL' } })),
    )
    await expect(gateway.getSettings()).resolves.toEqual({
      ok: true,
      value: {
        version: 1,
        preparationDays: 2,
        regions: [
          {
            name: 'Capital',
            postalCodeStart: '01000000',
            postalCodeEnd: '01999999',
            methods: [
              {
                code: '1',
                name: 'Padrão',
                fee: '15.00',
                freeShippingMinSubtotal: '199.90',
                transitMinDays: 2,
                transitMaxDays: 4,
              },
            ],
          },
        ],
        updatedAt: '2026-12-29T02:37:57Z',
        updatedByUserId: '97533e21-14b4-4ecc-afa0-588fe6305e4b',
      },
    })
    expect(requests.map(path)).toEqual(['GET /api/v1/admin/shipping/settings'])
  })

  it('loja que nunca salvou: versão 0, sem regiões nem data', async () => {
    const { gateway } = setup(() =>
      json(200, {
        version: 0,
        preparation_days: 0,
        regions: [],
        updated_at: null,
        updated_by_user_id: null,
      }),
    )
    await expect(gateway.getSettings()).resolves.toMatchObject({
      ok: true,
      value: { version: 0, regions: [], updatedAt: null, updatedByUserId: null },
    })
  })

  it.each([
    ['versão não inteira', { ...SETTINGS, version: '1' }],
    ['preparo fracionado', { ...SETTINGS, preparation_days: 1.5 }],
    ['regiões ausentes', { ...SETTINGS, regions: undefined }],
    ['updated_at numérico', { ...SETTINGS, updated_at: 1 }],
    ['autor ausente', { ...SETTINGS, updated_by_user_id: undefined }],
    ['CEP fora do padrão', { ...SETTINGS, regions: [{ ...REGION, postal_code_end: 1999999 }] }],
    ['CEP com hífen', { ...SETTINGS, regions: [{ ...REGION, postal_code_start: '01000-000' }] }],
    ['código ausente', withMethod({ code: undefined })],
    ['moeda diferente', withMethod({ fee: { amount: '1.00', currency: 'USD' } })],
    ['valor não decimal', withMethod({ fee: { amount: '1,00', currency: 'BRL' } })],
    ['valor numérico', withMethod({ fee: { amount: 1, currency: 'BRL' } })],
    ['subtotal ausente', withMethod({ free_shipping_min_subtotal: undefined })],
    ['prazo texto', withMethod({ transit_max_days: '4' })],
  ])('%s → unexpected', async (_, body) => {
    const { gateway } = setup(() => json(200, body))
    await expect(gateway.getSettings()).resolves.toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [503, 'unavailable'],
    [404, 'unexpected'],
    [422, 'unexpected'],
  ])('%i → %s', async (status, kind) => {
    const { gateway } = setup(() => json(status, { error: { code: 'x', message: 'x' } }))
    await expect(gateway.getSettings()).resolves.toEqual({ ok: false, error: { kind } })
  })
})

describe('replaceSettings', () => {
  it('envia exatamente o corpo recebido e converte a resposta', async () => {
    const { gateway, requests } = setup(() => json(200, SETTINGS))
    await expect(gateway.replaceSettings(INPUT)).resolves.toMatchObject({
      ok: true,
      value: { version: 1 },
    })
    expect(requests.map(path)).toEqual(['PUT /api/v1/admin/shipping/settings'])
    expect(await requests[0].json()).toEqual(INPUT)
  })

  it.each([
    [422, 'shipping_regions_overlap', { kind: 'validation', reason: 'shipping_regions_overlap' }],
    [422, 'validation_error', { kind: 'validation' }],
    [413, 'payload_too_large', { kind: 'validation', reason: 'payload_too_large' }],
    [413, 'outro', { kind: 'validation', reason: 'payload_too_large' }],
    [401, 'x', { kind: 'unauthorized' }],
    [403, 'x', { kind: 'forbidden' }],
    [503, 'x', { kind: 'unavailable' }],
    [409, 'x', { kind: 'unexpected' }],
    [500, 'shipping_regions_overlap', { kind: 'unexpected' }],
  ])('%i %s', async (status, code, error) => {
    const { gateway, requests } = setup(() => json(status, { error: { code, message: 'x' } }))
    await expect(gateway.replaceSettings(INPUT)).resolves.toEqual({ ok: false, error })
    expect(requests).toHaveLength(1)
  })

  it('falha de transporte → network, sem repetir', async () => {
    const { gateway, fetch } = setup(() => {
      throw new TypeError('falhou')
    })
    await expect(gateway.replaceSettings(INPUT)).resolves.toEqual({
      ok: false,
      error: { kind: 'network' },
    })
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
