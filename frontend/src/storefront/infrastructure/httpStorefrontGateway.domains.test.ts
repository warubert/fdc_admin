import { describe, expect, it } from 'vitest'
import { stubFetch } from '../../test/stubFetch'
import { createHttpStorefrontGateway } from './httpStorefrontGateway'

const BASE = '/api/v1/admin/storefront'
const settingsDto = {
  public_slug: 'loja-alfa',
  is_open: true,
  currency: 'BRL',
  timezone: 'America/Manaus',
  updated_at: 10,
}
const domainDto = { id: 'd1', hostname: 'loja.com', status: 'pending', created_at: 20 }
const gateway = (...replies: Parameters<typeof stubFetch>) => {
  const stub = stubFetch(...replies)
  return { ...stub, api: createHttpStorefrontGateway(stub.options) }
}

describe('gateway: configurações e domínios', () => {
  it('salva as configurações com o corpo completo', async () => {
    const { api, sent } = gateway({ body: settingsDto })
    const result = await api.saveSettings({ isOpen: true, timezone: 'America/Manaus' })
    expect(result.ok && result.value.timezone).toBe('America/Manaus')
    expect(`${sent[0].method} ${sent[0].path}`).toBe(`PUT ${BASE}/settings`)
    expect(JSON.parse(sent[0].text)).toEqual({
      is_open: true,
      timezone: 'America/Manaus',
      currency: 'BRL',
    })
  })

  it('lista, cadastra e remove domínios', async () => {
    const { api, sent } = gateway(
      { body: { items: [domainDto] } },
      { status: 201, body: { ...domainDto, status: 'verified' } },
      { status: 204 },
    )
    expect(await api.listDomains()).toEqual({
      ok: true,
      value: [{ id: 'd1', hostname: 'loja.com', status: 'pending', createdAt: 20 }],
    })
    const created = await api.registerDomain('loja.com')
    expect(created.ok && created.value.status).toBe('verified')
    expect(await api.removeDomain('d1')).toEqual({ ok: true, value: undefined })
    expect(sent.map(({ method, path }) => `${method} ${path}`)).toEqual([
      `GET ${BASE}/domains`,
      `POST ${BASE}/domains`,
      `DELETE ${BASE}/domains/d1`,
    ])
    expect(JSON.parse(sent[1].text)).toEqual({ hostname: 'loja.com' })
  })

  it('reconhece domain_taken e recusa situação desconhecida', async () => {
    const taken = gateway({
      status: 409,
      body: { error: { code: 'domain_taken', message: 'x' } },
    })
    expect(await taken.api.registerDomain('loja.com')).toEqual({
      ok: false,
      error: { kind: 'conflict', reason: 'domain_taken' },
    })
    const unknown = gateway({ body: { items: [{ ...domainDto, status: 'novo' }] } })
    expect(await unknown.api.listDomains()).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })
})
