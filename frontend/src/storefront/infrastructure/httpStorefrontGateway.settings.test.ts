import { describe, expect, it } from 'vitest'
import { stubFetch } from '../../test/stubFetch'
import { createHttpStorefrontGateway } from './httpStorefrontGateway'

const dto = {
  public_slug: 'loja-alfa',
  is_open: false,
  currency: 'BRL',
  timezone: 'America/Recife',
  updated_at: null,
}

describe('gateway: configurações', () => {
  it('lê as configurações', async () => {
    const { sent, options } = stubFetch({ body: dto })
    const result = await createHttpStorefrontGateway(options).getSettings()
    expect(sent[0]).toMatchObject({ method: 'GET', path: '/api/v1/admin/storefront/settings' })
    expect(result).toEqual({
      ok: true,
      value: {
        publicSlug: 'loja-alfa',
        isOpen: false,
        currency: 'BRL',
        timezone: 'America/Recife',
        updatedAt: null,
      },
    })
  })

  it.each([
    ['sem slug', { ...dto, public_slug: undefined }],
    ['moeda errada', { ...dto, currency: 'USD' }],
    ['fuso vazio', { ...dto, timezone: '' }],
    ['fuso inexistente', { ...dto, timezone: 'Marte/Cratera' }],
  ])('recusa corpo fora do contrato (%s)', async (_, body) => {
    const { options } = stubFetch({ body })
    const result = await createHttpStorefrontGateway(options).getSettings()
    expect(result).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })

  it.each([
    [401, { kind: 'unauthorized' }],
    [403, { kind: 'forbidden' }],
    [503, { kind: 'unavailable' }],
    [404, { kind: 'unexpected' }],
  ])('traduz %s', async (status, error) => {
    const { options } = stubFetch({ status })
    expect(await createHttpStorefrontGateway(options).getSettings()).toEqual({ ok: false, error })
  })
})
