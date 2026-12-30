import { describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import { carrier } from '../application/testing/fakeShippingGateway'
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

const CARRIER = {
  provider: 'superfrete',
  available: true,
  oauth_available: false,
  enabled: true,
  origin_postal_code: '50000123' as unknown,
  free_shipping_min_subtotal: { amount: '400.00', currency: 'BRL' } as unknown,
  connection: { status: 'connected', connected_at: '2026-12-30T15:00:00Z' as unknown },
}
const CARRIER_PATH = '/api/v1/admin/shipping/carrier'

describe('SuperFrete', () => {
  it('lê a situação', async () => {
    const { gateway, requests } = setup(() => json(200, CARRIER))
    await expect(gateway.getCarrier()).resolves.toEqual({ ok: true, value: carrier() })
    expect(requests.map(path)).toEqual([`GET ${CARRIER_PATH}`])
  })

  it('aceita os campos nulos', async () => {
    const { gateway } = setup(() =>
      json(200, {
        ...CARRIER,
        origin_postal_code: null,
        free_shipping_min_subtotal: null,
        connection: { status: 'disconnected', connected_at: null },
      }),
    )
    await expect(gateway.getCarrier()).resolves.toMatchObject({
      ok: true,
      value: {
        originPostalCode: null,
        freeShippingMinSubtotal: null,
        status: 'disconnected',
        connectedAt: null,
      },
    })
  })

  it.each([
    ['disponível ausente', { ...CARRIER, available: undefined }],
    ['estado desconhecido', { ...CARRIER, connection: { status: 'x', connected_at: null } }],
    ['conexão ausente', { ...CARRIER, connection: undefined }],
    ['CEP com hífen', { ...CARRIER, origin_postal_code: '50000-123' }],
    ['mínimo numérico', { ...CARRIER, free_shipping_min_subtotal: 400 }],
  ])('%s → unexpected', async (_, body) => {
    const { gateway } = setup(() => json(200, body))
    await expect(gateway.getCarrier()).resolves.toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })

  it('envia os três campos da configuração', async () => {
    const { gateway, requests } = setup(() => json(200, CARRIER))
    const input = { enabled: false, origin_postal_code: null, free_shipping_min_subtotal: null }
    await expect(gateway.replaceCarrier(input)).resolves.toMatchObject({ ok: true })
    expect(requests.map(path)).toEqual([`PUT ${CARRIER_PATH}`])
    expect(await requests[0].json()).toEqual(input)
  })

  it('envia o token só no corpo', async () => {
    const { gateway, requests } = setup(() => json(200, CARRIER))
    await expect(gateway.connectCarrier('segredo')).resolves.toMatchObject({ ok: true })
    expect(requests.map(path)).toEqual([`PUT ${CARRIER_PATH}/token`])
    expect(requests[0].url).not.toContain('segredo')
    expect(await requests[0].json()).toEqual({ token: 'segredo' })
  })

  it.each([
    [422, 'carrier_token_invalid', { kind: 'validation', reason: 'carrier_token_invalid' }],
    [422, 'carrier_origin_not_found', { kind: 'validation', reason: 'carrier_origin_not_found' }],
    [422, 'validation_error', { kind: 'validation' }],
    [503, 'carrier_unavailable', { kind: 'unavailable', reason: 'carrier_unavailable' }],
    [503, 'carrier_not_configured', { kind: 'unavailable', reason: 'carrier_not_configured' }],
    [503, 'service_unavailable', { kind: 'unavailable' }],
    [403, 'forbidden', { kind: 'forbidden' }],
  ])('token: %i %s', async (status, code, error) => {
    const { gateway, requests } = setup(() => json(status, { error: { code, message: 'x' } }))
    await expect(gateway.connectCarrier('x')).resolves.toEqual({ ok: false, error })
    expect(requests).toHaveLength(1)
  })

  it('desconecta com 204', async () => {
    const { gateway, requests } = setup(() => new Response(null, { status: 204 }))
    await expect(gateway.disconnectCarrier()).resolves.toEqual({ ok: true, value: undefined })
    expect(requests.map(path)).toEqual([`DELETE ${CARRIER_PATH}/connection`])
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
