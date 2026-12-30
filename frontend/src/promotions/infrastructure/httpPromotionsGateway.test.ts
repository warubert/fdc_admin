import { describe, expect, it, vi } from 'vitest'
import { stubFetch } from '../../test/stubFetch'
import type { CouponInput } from '../domain/coupon'
import { createHttpPromotionsGateway } from './httpPromotionsGateway'

const BASE = '/api/v1/admin/coupons'
const dto = {
  id: 'c1',
  code: 'DEZ',
  discount_type: 'percentage',
  discount_value: '10.00',
  currency: null,
  starts_at: 10,
  expires_at: null,
  usage_limit: 100,
  per_customer_limit: null,
  priority: 7,
  status: 'active',
  redemption_count: 3,
}
const value = {
  id: 'c1',
  code: 'DEZ',
  discountType: 'percentage',
  discountValue: '10.00',
  startsAt: 10,
  expiresAt: null,
  usageLimit: 100,
  perCustomerLimit: null,
  priority: 7,
  status: 'active',
  redemptionCount: 3,
}
const input: CouponInput = {
  code: 'DEZ',
  discountType: 'percentage',
  discountValue: '10',
  startsAt: null,
  expiresAt: 20,
  usageLimit: null,
  perCustomerLimit: 1,
  priority: 7,
  status: 'draft',
}
const gateway = (...replies: Parameters<typeof stubFetch>) => {
  const stub = stubFetch(...replies)
  return { ...stub, api: createHttpPromotionsGateway(stub.options) }
}

describe('gateway: cupons', () => {
  it('lista com o filtro e a página e converte a lista simples', async () => {
    const { api, sent } = gateway({ body: [dto] })
    expect(await api.listCoupons({ status: 'archived', limit: 25, offset: 50 })).toEqual({
      ok: true,
      value: [value],
    })
    expect(sent[0]).toMatchObject({
      method: 'GET',
      path: `${BASE}?status=archived&limit=25&offset=50`,
    })
  })

  it('cria, lê, substitui e arquiva', async () => {
    const { api, sent } = gateway({ status: 201, body: dto }, { body: dto })
    for (const result of [
      await api.createCoupon(input),
      await api.getCoupon('c1'),
      await api.saveCoupon('c1', input),
      await api.archiveCoupon('c1'),
    ]) {
      expect(result).toEqual({ ok: true, value })
    }
    expect(sent.map(({ method, path }) => `${method} ${path}`)).toEqual([
      `POST ${BASE}`,
      `GET ${BASE}/c1`,
      `PUT ${BASE}/c1`,
      `DELETE ${BASE}/c1`,
    ])
    for (const index of [0, 2]) {
      // Todos os campos, com os vazios nulos: o `PUT` substitui tudo.
      expect(JSON.parse(sent[index].text)).toEqual({
        code: 'DEZ',
        discount_type: 'percentage',
        discount_value: '10',
        starts_at: null,
        expires_at: 20,
        usage_limit: null,
        per_customer_limit: 1,
        priority: 7,
        status: 'draft',
      })
    }
  })

  it.each([
    { discount_type: 'x' },
    { discount_value: 10 },
    { discount_value: '1e1' },
    { status: 'x' },
    { starts_at: '1' },
    { usage_limit: 1.5 },
    { priority: null },
    { redemption_count: '3' },
    { code: 1 },
  ])('recusa %j fora do contrato', async (wrong) => {
    const { api } = gateway({ body: { ...dto, ...wrong } })
    expect(await api.getCoupon('c1')).toEqual({ ok: false, error: { kind: 'unexpected' } })
    const list = gateway({ body: [dto, { ...dto, ...wrong }] })
    expect((await list.api.listCoupons({ limit: 25, offset: 0 })).ok).toBe(false)
  })

  it('campos opcionais ausentes valem null; um objeto não é lista', async () => {
    // `undefined` sai do JSON.
    const { api } = gateway({ body: { ...dto, starts_at: undefined, usage_limit: undefined } })
    expect(await api.getCoupon('c1')).toMatchObject({
      ok: true,
      value: { startsAt: null, usageLimit: null },
    })
    const list = gateway({ body: { items: [dto] } })
    expect((await list.api.listCoupons({ limit: 25, offset: 0 })).ok).toBe(false)
  })

  it.each([
    [400, 'not_found'],
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not_found'],
    [409, 'conflict'],
    [422, 'validation'],
    [503, 'unavailable'],
    [500, 'unexpected'],
  ])('%i ao salvar vira %s', async (status, kind) => {
    const { api } = gateway({ status, body: { error: { code: 'x', message: 'x' } } })
    expect(await api.saveCoupon('c1', input)).toEqual({ ok: false, error: { kind } })
  })

  it('429 traz a espera, e a falha de rede é reconhecida', async () => {
    const limited = gateway({ status: 429, headers: { 'Retry-After': '30' } })
    expect(await limited.api.createCoupon(input)).toEqual({
      ok: false,
      error: { kind: 'unavailable', retryAfterSeconds: 30 },
    })
    const offline = gateway(new TypeError('x'))
    expect(await offline.api.createCoupon(input)).toEqual({ ok: false, error: { kind: 'network' } })
    expect(offline.sent).toHaveLength(1)
  })

  it('a criação nunca é repetida, nem após renovar a sessão', async () => {
    const stub = stubFetch({ status: 401 })
    const onUnauthorized = vi.fn(async () => {
      stub.options.credentials.set('novo')
      return true
    })
    await createHttpPromotionsGateway({ ...stub.options, onUnauthorized }).createCoupon(input)
    expect(stub.sent).toHaveLength(1)
  })
})
