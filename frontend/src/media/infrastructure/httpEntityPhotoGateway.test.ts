import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import {
  createHttpMaterialPhotoGateway,
  createHttpProductPhotoGateway,
} from './httpEntityPhotoGateway'

const ID = '8d0e7c4a-1b2f-4c3d-9e8f-0a1b2c3d4e5f'
const photoDto = { content_type: 'image/png', size_bytes: 2048, updated_at: '2026-12-27T12:00:00Z' }
const photo = { contentType: 'image/png', sizeBytes: 2048, updatedAt: '2026-12-27T12:00:00Z' }

const ROUTES = [
  [
    'produto',
    createHttpProductPhotoGateway,
    `http://api.test/api/v1/admin/catalog/products/${ID}/photo`,
  ],
  [
    'material',
    createHttpMaterialPhotoGateway,
    `http://api.test/api/v1/admin/materials/${ID}/photo`,
  ],
] as const

const fail =
  (code: number, errorCode = 'code') =>
  () =>
    Response.json({ error: { code: errorCode, message: 'mensagem do servidor' } }, { status: code })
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

describe.each(ROUTES)('foto do %s', (_name, create, url) => {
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
    const gateway = create({
      baseUrl: 'http://api.test/',
      credentials,
      onUnauthorized,
      fetch: fetcher,
    })
    return { gateway, requests, credentials, onUnauthorized }
  }

  describe('download', () => {
    it('devolve o conteúdo como Blob, com o token', async () => {
      const { gateway, requests } = setup(
        () => new Response(new Blob(['png'], { type: 'image/png' }), { status: 200 }),
      )
      const result = await gateway.download(ID)
      expect(result.ok).toBe(true)
      if (result.ok) expect(await result.value.text()).toBe('png')
      expect(requests[0].method).toBe('GET')
      expect(requests[0].url).toBe(url)
      expect(requests[0].headers.get('Authorization')).toBe('Bearer secret-token')
    })

    it.each([
      [401, 'unauthorized'],
      [403, 'forbidden'],
      [404, 'not_found'],
      [503, 'unavailable'],
      [500, 'unexpected'],
    ])('%i → %s', async (status, kind) => {
      const { gateway } = setup(fail(status))
      expect(await gateway.download(ID)).toEqual({ ok: false, error: { kind } })
    })

    it('repete a consulta depois de renovar a sessão', async () => {
      let calls = 0
      const { gateway, credentials } = setup(
        () => {
          calls += 1
          return calls === 1 ? fail(401)() : new Response(new Blob(['x']), { status: 200 })
        },
        vi.fn(async () => {
          credentials.set('novo-token')
          return true
        }),
      )
      expect((await gateway.download(ID)).ok).toBe(true)
      expect(calls).toBe(2)
    })

    it('falha de rede vira network', async () => {
      const { gateway } = setup(() => {
        throw new TypeError('Failed to fetch')
      })
      expect(await gateway.download(ID)).toEqual({ ok: false, error: { kind: 'network' } })
    })
  })

  describe('upload', () => {
    it('envia o arquivo cru com PUT e devolve os metadados', async () => {
      const { gateway, requests } = setup(() => Response.json(photoDto))
      const file = new File(['conteudo'], 'foto.png', { type: 'image/png' })
      expect(await gateway.upload(ID, file)).toEqual({ ok: true, value: photo })
      expect(requests[0].method).toBe('PUT')
      expect(requests[0].url).toBe(url)
      expect(requests[0].headers.get('Content-Type')).toBe('image/png')
      expect(await requests[0].text()).toBe('conteudo')
    })

    it.each([
      ['unsupported_photo_type', 422, { kind: 'validation', reason: 'unsupported_photo_type' }],
      ['photo_too_large', 422, { kind: 'validation', reason: 'photo_too_large' }],
      ['validation_error', 422, { kind: 'validation' }],
      ['not_found', 404, { kind: 'not_found' }],
    ])('%s → erro traduzido', async (code, status, error) => {
      const { gateway } = setup(fail(status, code))
      expect(await gateway.upload(ID, new Blob(['x'], { type: 'image/png' }))).toEqual({
        ok: false,
        error,
      })
    })

    it('nunca repete o envio após 401', async () => {
      const { gateway, requests, onUnauthorized } = setup(fail(401))
      expect(await gateway.upload(ID, new Blob(['x'], { type: 'image/png' }))).toEqual({
        ok: false,
        error: { kind: 'unauthorized' },
      })
      expect(requests).toHaveLength(1)
      expect(onUnauthorized).toHaveBeenCalledTimes(1)
    })

    it('resposta fora do contrato vira unexpected', async () => {
      const { gateway } = setup(() => Response.json({ ...photoDto, content_type: 'image/gif' }))
      expect(await gateway.upload(ID, new Blob(['x'], { type: 'image/png' }))).toEqual(unexpected)
    })
  })

  describe('remove', () => {
    it('DELETE com 204', async () => {
      const { gateway, requests } = setup(() => new Response(null, { status: 204 }))
      expect(await gateway.remove(ID)).toEqual({ ok: true, value: undefined })
      expect(requests[0].method).toBe('DELETE')
      expect(requests[0].url).toBe(url)
    })

    it('404 → not_found', async () => {
      const { gateway } = setup(fail(404))
      expect(await gateway.remove(ID)).toEqual({ ok: false, error: { kind: 'not_found' } })
    })
  })
})
