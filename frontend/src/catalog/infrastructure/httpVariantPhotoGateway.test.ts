import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import { createHttpVariantPhotoGateway } from './httpVariantPhotoGateway'

const VARIANT_ID = '8d0e7c4a-1b2f-4c3d-9e8f-0a1b2c3d4e5f'
const PHOTO_ID = '33333333-3333-4333-8333-333333333333'
const BASE = `http://api.test/api/v1/admin/catalog/variants/${VARIANT_ID}/photos`

const photoDto = {
  id: PHOTO_ID,
  variant_id: VARIANT_ID,
  content_type: 'image/png',
  size_bytes: 2048,
  position: 0,
  created_at: '2026-12-20T13:00:00Z',
}
const photo = {
  id: PHOTO_ID,
  variantId: VARIANT_ID,
  contentType: 'image/png',
  sizeBytes: 2048,
  position: 0,
  createdAt: '2026-12-20T13:00:00Z',
}

function setup(
  responder: (request: Request) => Response,
  onUnauthorized = vi.fn(async () => false),
) {
  const requests: Request[] = []
  const credentials = createCredentialStore()
  credentials.set('secret-token')
  const fetcher = vi.fn(async (request: Request) => {
    requests.push(request.clone())
    return responder(request)
  }) as unknown as typeof fetch
  const gateway = createHttpVariantPhotoGateway({
    baseUrl: 'http://api.test/',
    credentials,
    onUnauthorized,
    fetch: fetcher,
  })
  return { gateway, requests, credentials }
}

const fail =
  (code: number, errorCode = 'code') =>
  () =>
    Response.json({ error: { code: errorCode, message: 'mensagem do servidor' } }, { status: code })
const noContent = () => new Response(null, { status: 204 })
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

describe('list', () => {
  it('devolve as fotos com o token', async () => {
    const { gateway, requests } = setup(() => Response.json([photoDto]))
    expect(await gateway.list(VARIANT_ID)).toEqual({ ok: true, value: [photo] })
    expect(requests[0].url).toBe(BASE)
    expect(requests[0].headers.get('Authorization')).toBe('Bearer secret-token')
  })

  it.each([
    ['tipo desconhecido', { content_type: 'image/gif' }],
    ['posição negativa', { position: -1 }],
    ['outra variante', { variant_id: 'outra' }],
    ['data inválida', { created_at: 'x' }],
  ])('%s vira unexpected', async (_name, change) => {
    const { gateway } = setup(() => Response.json([{ ...photoDto, ...change }]))
    expect(await gateway.list(VARIANT_ID)).toEqual(unexpected)
  })

  it.each([
    [403, 'forbidden'],
    [404, 'not_found'],
    [500, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    expect(await setup(fail(code)).gateway.list(VARIANT_ID)).toEqual({ ok: false, error: { kind } })
  })
})

describe('download', () => {
  it('busca o conteúdo como blob com o token', async () => {
    const { gateway, requests } = setup(
      () => new Response(new Blob(['png'], { type: 'image/png' }), { status: 200 }),
    )
    const result = await gateway.download(VARIANT_ID, PHOTO_ID)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.type).toBe('image/png')
      expect(await result.value.text()).toBe('png')
    }
    expect(requests[0].url).toBe(`${BASE}/${PHOTO_ID}`)
    expect(requests[0].headers.get('Authorization')).toBe('Bearer secret-token')
  })

  it('401 com renovação aceita repete a consulta com o novo token', async () => {
    let calls = 0
    const onUnauthorized = vi.fn(async () => {
      credentials.set('novo-token')
      return true
    })
    const { gateway, requests, credentials } = setup(() => {
      calls += 1
      return calls === 1
        ? new Response(null, { status: 401 })
        : new Response(new Blob(['x'], { type: 'image/jpeg' }), { status: 200 })
    }, onUnauthorized)
    expect((await gateway.download(VARIANT_ID, PHOTO_ID)).ok).toBe(true)
    expect(requests).toHaveLength(2)
  })

  it.each([
    [404, 'not_found'],
    [503, 'unavailable'],
  ])('mapeia %i', async (code, kind) => {
    expect(await setup(fail(code)).gateway.download(VARIANT_ID, PHOTO_ID)).toEqual({
      ok: false,
      error: { kind },
    })
  })
})

describe('upload', () => {
  const file = new Blob(['bytes'], { type: 'image/png' })

  it('envia o arquivo como corpo, com o tipo dele, e devolve a foto', async () => {
    const { gateway, requests } = setup(() => Response.json(photoDto, { status: 201 }))
    expect(await gateway.upload(VARIANT_ID, file)).toEqual({ ok: true, value: photo })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(BASE)
    expect(requests[0].headers.get('Content-Type')).toBe('image/png')
    expect(requests[0].headers.get('Authorization')).toBe('Bearer secret-token')
    expect(await requests[0].text()).toBe('bytes')
  })

  it.each([
    [409, 'photo_limit_reached', { kind: 'conflict', reason: 'photo_limit_reached' }],
    [422, 'unsupported_photo_type', { kind: 'validation', reason: 'unsupported_photo_type' }],
    [422, 'photo_too_large', { kind: 'validation', reason: 'photo_too_large' }],
    [422, 'validation_error', { kind: 'validation' }],
    [404, 'not_found', { kind: 'not_found' }],
    [503, 'unavailable', { kind: 'unavailable' }],
    [200, 'x', { kind: 'unexpected' }],
  ])('%i %s', async (code, errorCode, error) => {
    expect(await setup(fail(code, errorCode)).gateway.upload(VARIANT_ID, file)).toEqual({
      ok: false,
      error,
    })
  })

  it('401 não repete o envio', async () => {
    const { gateway, requests } = setup(
      fail(401),
      vi.fn(async () => true),
    )
    expect(await gateway.upload(VARIANT_ID, file)).toEqual({
      ok: false,
      error: { kind: 'unauthorized' },
    })
    expect(requests).toHaveLength(1)
  })
})

describe('reorder e remove', () => {
  it('PUT com todos os ids, na ordem', async () => {
    const { gateway, requests } = setup(noContent)
    expect(await gateway.reorder(VARIANT_ID, ['b', 'a'])).toEqual({ ok: true, value: undefined })
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(BASE)
    expect(await requests[0].json()).toEqual({ photo_ids: ['b', 'a'] })
  })

  it('DELETE da foto', async () => {
    const { gateway, requests } = setup(noContent)
    expect(await gateway.remove(VARIANT_ID, PHOTO_ID)).toEqual({ ok: true, value: undefined })
    expect(requests[0].method).toBe('DELETE')
    expect(requests[0].url).toBe(`${BASE}/${PHOTO_ID}`)
  })

  it.each([
    ['reorder', 422, 'validation'],
    ['reorder', 404, 'not_found'],
    ['remove', 404, 'not_found'],
    ['remove', 403, 'forbidden'],
  ] as const)('%s %i → %s', async (method, code, kind) => {
    const { gateway } = setup(fail(code))
    const result =
      method === 'reorder'
        ? await gateway.reorder(VARIANT_ID, ['a'])
        : await gateway.remove(VARIANT_ID, PHOTO_ID)
    expect(result).toEqual({ ok: false, error: { kind } })
  })
})
