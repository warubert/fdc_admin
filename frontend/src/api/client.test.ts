import { afterEach, describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../identity/application/credentials'
import { apiBaseUrl, createApiClients, createAuthorizedClient } from './client'
import type { paths as IdentityPaths } from './generated/identity'

describe('apiBaseUrl', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('usa localhost por padrão, same-site com o Admin local (cookie de refresh)', () => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', '')
    expect(apiBaseUrl()).toBe('http://localhost:3000')
  })

  it('respeita NEXT_PUBLIC_API_BASE_URL', () => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.example.test')
    expect(apiBaseUrl()).toBe('https://api.example.test')
  })
})

describe('API clients', () => {
  it('uses the configured base URL and typed login contract', async () => {
    let request: Request | undefined
    const fetcher: typeof fetch = async (input) => {
      request = input as Request
      return Response.json({ access_token: 'test-token', token_type: 'Bearer', expires_at: 123 })
    }
    const clients = createApiClients('http://localhost:3000/', fetcher)
    const result = await clients.identity.POST('/api/v1/auth/login', {
      body: { email: 'admin@example.test', password: 'test-password' },
    })

    expect(request?.url).toBe('http://localhost:3000/api/v1/auth/login')
    expect(request?.method).toBe('POST')
    expect(await request?.json()).toEqual({
      email: 'admin@example.test',
      password: 'test-password',
    })
    expect(result.data?.token_type).toBe('Bearer')
  })

  it('preserves API errors and caller-supplied authorization', async () => {
    let request: Request | undefined
    const fetcher: typeof fetch = async (input) => {
      request = input as Request
      return Response.json(
        { error: { code: 'unauthorized', message: 'Unauthorized' } },
        { status: 401 },
      )
    }
    const clients = createApiClients('http://localhost:3000', fetcher)
    const result = await clients.identity.GET('/api/v1/identity', {
      headers: { Authorization: 'Bearer test-token' },
    })

    expect(request?.headers.get('Authorization')).toBe('Bearer test-token')
    expect(result.response.status).toBe(401)
    expect(result.error?.error.code).toBe('unauthorized')
  })

  it('sends the required idempotency key for stock movements', async () => {
    let request: Request | undefined
    const fetcher: typeof fetch = async (input) => {
      request = input as Request
      return Response.json({}, { status: 201 })
    }
    const clients = createApiClients('http://localhost:3000', fetcher)
    const key = 'b1b66b00-4bdb-40d1-a0d4-8dd13b962cdf'
    await clients.inventory.POST('/api/v1/admin/inventory/variants/{variant_id}/movements', {
      params: { path: { variant_id: 'variant-id' }, header: { 'Idempotency-Key': key } },
      body: { movement_type: 'inbound', quantity: 3, reason: 'opening_stock' },
    })

    expect(request?.url).toBe(
      'http://localhost:3000/api/v1/admin/inventory/variants/variant-id/movements',
    )
    expect(request?.headers.get('Idempotency-Key')).toBe(key)
    expect(await request?.json()).toEqual({
      movement_type: 'inbound',
      quantity: 3,
      reason: 'opening_stock',
    })
  })
})

afterEach(() => vi.restoreAllMocks())

type Responder = (request: Request) => Response

function setup(status = 200, responder?: Responder) {
  const requests: Request[] = []
  const fetcher = vi.fn(async (input: Request) => {
    requests.push(input)
    if (responder) return responder(input)
    return status === 204
      ? new Response(null, { status })
      : Response.json({ error: { code: 'x', message: 'y' } }, { status })
  }) as unknown as typeof fetch
  const credentials = createCredentialStore()
  const onUnauthorized = vi.fn(async () => false)
  const client = createAuthorizedClient<IdentityPaths>({
    baseUrl: 'http://api.test/',
    credentials,
    onUnauthorized,
    fetch: fetcher,
  })
  return { client, credentials, onUnauthorized, requests }
}

/** 401 para o token antigo; 200 com identidade vazia para qualquer outro. */
const rejectsOldToken: Responder = (request) =>
  request.headers.get('Authorization') === 'Bearer old-token'
    ? Response.json({ error: { code: 'x', message: 'y' } }, { status: 401 })
    : Response.json({ id: 'u', email: 'e', memberships: [], active_tenant_id: null })

describe('createAuthorizedClient', () => {
  it('injeta o bearer do CredentialStore', async () => {
    const { client, credentials, requests } = setup()
    credentials.set('secret-token')
    await client.GET('/api/v1/identity')
    expect(requests[0].url).toBe('http://api.test/api/v1/identity')
    expect(requests[0].headers.get('Authorization')).toBe('Bearer secret-token')
  })

  it('não envia Authorization sem token', async () => {
    const { client, requests } = setup()
    await client.GET('/api/v1/identity')
    expect(requests[0].headers.has('Authorization')).toBe(false)
  })

  it('chama onUnauthorized uma única vez por token ao receber 401', async () => {
    const { client, credentials, onUnauthorized } = setup(401)
    credentials.set('secret-token')
    await client.GET('/api/v1/identity')
    await client.PUT('/api/v1/identity/tenant', { body: { tenant_id: 't' } })
    expect(onUnauthorized).toHaveBeenCalledTimes(1)

    credentials.set('another-token')
    await client.GET('/api/v1/identity')
    expect(onUnauthorized).toHaveBeenCalledTimes(2)
  })

  it('401 simultâneos com o mesmo token compartilham uma única renovação', async () => {
    const { client, credentials, onUnauthorized } = setup(401)
    credentials.set('secret-token')
    await Promise.all([client.GET('/api/v1/identity'), client.GET('/api/v1/identity')])
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('depois de renovar, repete uma vez a consulta GET com o novo token', async () => {
    const { client, credentials, onUnauthorized, requests } = setup(200, rejectsOldToken)
    onUnauthorized.mockImplementation(async () => {
      credentials.set('new-token')
      return true
    })
    credentials.set('old-token')

    const { response, data } = await client.GET('/api/v1/identity')

    expect(onUnauthorized).toHaveBeenCalledTimes(1)
    expect(response.status).toBe(200)
    expect(data?.id).toBe('u')
    expect(requests.map((request) => request.headers.get('Authorization'))).toEqual([
      'Bearer old-token',
      'Bearer new-token',
    ])
  })

  it('não repete mutações depois de renovar; devolve o 401 original', async () => {
    const { client, credentials, onUnauthorized, requests } = setup(200, rejectsOldToken)
    onUnauthorized.mockImplementation(async () => {
      credentials.set('new-token')
      return true
    })
    credentials.set('old-token')

    const { response } = await client.PUT('/api/v1/identity/tenant', {
      body: { tenant_id: 't' },
    })

    expect(onUnauthorized).toHaveBeenCalledTimes(1)
    expect(response.status).toBe(401)
    expect(requests).toHaveLength(1)
  })

  it('se outra chamada já renovou o token, repete o GET sem renovar de novo', async () => {
    const { client, credentials, onUnauthorized, requests } = setup(200, (request) => {
      // Renovação concorrente concluída enquanto esta requisição estava em voo.
      if (request.headers.get('Authorization') === 'Bearer old-token') credentials.set('new-token')
      return rejectsOldToken(request)
    })
    credentials.set('old-token')

    const { response } = await client.GET('/api/v1/identity')

    expect(onUnauthorized).not.toHaveBeenCalled()
    expect(response.status).toBe(200)
    expect(requests[1].headers.get('Authorization')).toBe('Bearer new-token')
  })

  it('sem renovação, devolve o 401 sem repetir', async () => {
    const { client, credentials, requests } = setup(200, rejectsOldToken)
    credentials.set('old-token')
    const { response } = await client.GET('/api/v1/identity')
    expect(response.status).toBe(401)
    expect(requests).toHaveLength(1)
  })

  it('não chama onUnauthorized no 401 do logout nem do refresh', async () => {
    const { client, credentials, onUnauthorized } = setup(401)
    credentials.set('secret-token')
    await client.POST('/api/v1/auth/logout')
    await client.POST('/api/v1/auth/refresh')
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  it('repassa o AbortSignal', async () => {
    const { client, credentials, requests } = setup()
    credentials.set('secret-token')
    const controller = new AbortController()
    await client.GET('/api/v1/identity', { signal: controller.signal })
    controller.abort()
    expect(requests[0].signal.aborted).toBe(true)
  })

  it('não registra token nem cabeçalhos no console', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => {}),
    )
    const { client, credentials } = setup(401)
    credentials.set('secret-token')
    await client.GET('/api/v1/identity')
    for (const spy of spies) expect(spy).not.toHaveBeenCalled()
  })
})
