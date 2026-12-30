import { describe, expect, it, vi } from 'vitest'
import { stubFetch } from '../../test/stubFetch'
import { toStoreInformationInput, draftFrom } from '../domain/storeInformation'
import { storeInformation } from '../application/testing/fakeContentGateway'
import { createHttpContentGateway } from './httpContentGateway'

const BASE = '/api/v1/admin/storefront/store-information'
const logo = { id: 'i1', content_type: 'image/png', size_bytes: 3, uploaded_at: 10 }
const info = { display_name: 'Loja', social_links: {}, seo: {}, logo }
const view = { draft: info, published: null, published_at: null, published_by_user_id: null }
const gateway = (...replies: Parameters<typeof stubFetch>) => {
  const stub = stubFetch(...replies)
  return { ...stub, api: createHttpContentGateway(stub.options) }
}

describe('gateway: informações da loja', () => {
  it('lê e converte', async () => {
    const { api, sent } = gateway({ body: view })
    const result = await api.getStoreInformation()
    expect(sent[0]).toMatchObject({ method: 'GET', path: BASE })
    expect(result).toMatchObject({
      ok: true,
      value: {
        published: null,
        draft: {
          displayName: 'Loja',
          description: null,
          legalName: null,
          cnpj: null,
          address: null,
          logo: { id: 'i1', contentType: 'image/png', sizeBytes: 3, uploadedAt: 10 },
        },
      },
    })
  })

  it('lê a razão social e o CNPJ e os devolve ao salvar', async () => {
    const legal = { legal_name: 'Alfa Ltda', cnpj: '11222333000181' }
    const { api, sent } = gateway(
      { body: { ...view, draft: { ...info, ...legal } } },
      { body: view },
    )
    const result = await api.getStoreInformation()
    const draft = result.ok ? result.value.draft : null
    expect(draft).toMatchObject({ legalName: 'Alfa Ltda', cnpj: '11222333000181' })
    await api.saveStoreInformation(toStoreInformationInput(draftFrom(draft)))
    expect(JSON.parse(sent[1].text)).toMatchObject(legal)
  })

  it('envia nulos quando a razão social e o CNPJ estão vazios', async () => {
    const { api, sent } = gateway({ body: view })
    await api.saveStoreInformation(toStoreInformationInput(draftFrom(storeInformation())))
    expect(JSON.parse(sent[0].text)).toMatchObject({ legal_name: null, cnpj: null })
  })

  it('lê a faixa de aviso e a devolve ao salvar', async () => {
    const announcement = { text: 'Frete grátis', target_url: '/paginas/frete' }
    const { api, sent } = gateway(
      { body: { ...view, draft: { ...info, announcement } } },
      { body: view },
    )
    const result = await api.getStoreInformation()
    const draft = result.ok ? result.value.draft : null
    expect(draft?.announcement).toEqual({ text: 'Frete grátis', targetUrl: '/paginas/frete' })
    await api.saveStoreInformation(toStoreInformationInput(draftFrom(draft)))
    expect(JSON.parse(sent[1].text).announcement).toEqual(announcement)
  })

  it.each([undefined, null, {}, { text: null, target_url: null }])(
    'sem faixa (%j), lê e envia null',
    async (announcement) => {
      const { api, sent } = gateway(
        { body: { ...view, draft: { ...info, announcement } } },
        { body: view },
      )
      const result = await api.getStoreInformation()
      const draft = result.ok ? result.value.draft : null
      expect(draft).toHaveProperty('announcement', null)
      await api.saveStoreInformation(toStoreInformationInput(draftFrom(draft)))
      expect(JSON.parse(sent[1].text)).toHaveProperty('announcement', null)
    },
  )

  it.each([
    { legal_name: 1 },
    { cnpj: 1 },
    { announcement: 'Aviso' },
    { announcement: [] },
    { announcement: { text: 1 } },
    { announcement: { text: 'Aviso', target_url: 1 } },
  ])('recusa %j fora do contrato', async (wrong) => {
    const { api } = gateway({ body: { ...view, draft: { ...info, ...wrong } } })
    expect(await api.getStoreInformation()).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })

  it('salva o corpo inteiro em snake_case, sem logo', async () => {
    const { api, sent } = gateway({ body: view })
    const input = toStoreInformationInput({
      ...draftFrom(storeInformation()),
      city: 'Recife',
      state: 'PE',
    })
    await api.saveStoreInformation(input)
    expect(sent[0]).toMatchObject({ method: 'PUT', path: BASE })
    const body = JSON.parse(sent[0].text)
    expect(body).toMatchObject({
      display_name: 'Loja Alfa',
      contact_email: 'contato@example.test',
      address: { city: 'Recife', state: 'PE', postal_code: null },
      social_links: { instagram_url: null },
      seo: { title: null, description: null },
    })
    expect(body).not.toHaveProperty('logo')
  })

  it('publica e traduz o rascunho ausente', async () => {
    const { api, sent } = gateway({
      status: 409,
      body: { error: { code: 'store_information_draft_missing', message: 'x' } },
    })
    expect(await api.publishStoreInformation()).toEqual({
      ok: false,
      error: { kind: 'conflict', reason: 'store_information_draft_missing' },
    })
    expect(sent[0]).toMatchObject({ method: 'POST', path: `${BASE}/publish` })
  })

  it('baixa, envia o arquivo cru e remove o logo', async () => {
    const { api, sent } = gateway(
      { blob: new Blob(['abc'], { type: 'image/png' }) },
      { body: logo },
      { status: 204 },
    )
    const blob = await api.downloadLogo()
    expect(blob.ok && blob.value.size).toBe(3)
    const uploaded = await api.uploadLogo(new Blob(['xyz'], { type: 'image/png' }))
    expect(uploaded).toMatchObject({ ok: true, value: { id: 'i1' } })
    expect(sent[1]).toMatchObject({ method: 'PUT', path: `${BASE}/logo`, text: 'xyz' })
    expect(sent[1].headers.get('Content-Type')).toBe('image/png')
    expect(await api.removeLogo()).toEqual({ ok: true, value: undefined })
    expect(sent[2]).toMatchObject({ method: 'DELETE', path: `${BASE}/logo` })
  })

  it.each(['photo_too_large', 'unsupported_photo_type'])('traduz %s', async (code) => {
    const { api } = gateway({ status: 422, body: { error: { code, message: 'x' } } })
    expect(await api.uploadLogo(new Blob(['x']))).toEqual({
      ok: false,
      error: { kind: 'validation', reason: code },
    })
  })

  it('recusa corpo fora do contrato', async () => {
    const { api } = gateway({ body: { ...view, draft: { display_name: 1 } } })
    expect(await api.getStoreInformation()).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })

  it('só as consultas são repetidas após renovar a sessão', async () => {
    const stub = stubFetch({ status: 401 }, { body: view }, { status: 401 })
    const onUnauthorized = vi.fn(async () => {
      stub.options.credentials.set(`novo-${onUnauthorized.mock.calls.length}`)
      return true
    })
    const api = createHttpContentGateway({ ...stub.options, onUnauthorized })
    expect((await api.getStoreInformation()).ok).toBe(true)
    expect(stub.sent).toHaveLength(2)
    expect((await api.publishStoreInformation()).ok).toBe(false)
    expect(stub.sent).toHaveLength(3)
  })
})
