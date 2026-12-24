import { describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../application/credentials'
import { createHttpIdentityGateway, type LockRunner } from './httpIdentityGateway'

type Responder = (request: Request) => Response | Promise<Response>

const identityDto = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'pessoa@example.test',
  active_tenant_id: null,
  memberships: [
    {
      tenant_id: 'tenant-a',
      name: 'Loja Alfa',
      slug: 'loja-alfa',
      is_owner: true,
      role: 'owner',
      permissions: ['catalog.products.read'],
    },
  ],
}

const errorBody = { error: { code: 'code', message: 'mensagem do servidor' } }

function setup(responder: Responder) {
  const requests: Request[] = []
  const fetcher = vi.fn(async (request: Request) => {
    requests.push(request)
    return responder(request)
  }) as unknown as typeof fetch
  const credentials = createCredentialStore()
  credentials.set('secret-token')
  const onUnauthorized = vi.fn(async () => false)
  const gateway = createHttpIdentityGateway({
    baseUrl: 'http://api.test',
    credentials,
    onUnauthorized,
    fetch: fetcher,
  })
  return { gateway, requests, onUnauthorized }
}

const status = (code: number, headers?: Record<string, string>) => () =>
  Response.json(errorBody, { status: code, headers })

describe('httpIdentityGateway.login', () => {
  it('autentica sem enviar Authorization', async () => {
    const { gateway, requests } = setup(() =>
      Response.json({ access_token: 'new-token', token_type: 'Bearer', expires_at: 1900000000 }),
    )
    const result = await gateway.login({ email: 'pessoa@example.test', password: 'senha' })
    expect(result).toEqual({ ok: true, value: { accessToken: 'new-token', expiresAt: 1900000000 } })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe('http://api.test/api/v1/auth/login')
    expect(requests[0].headers.has('Authorization')).toBe(false)
    expect(await requests[0].json()).toEqual({ email: 'pessoa@example.test', password: 'senha' })
  })

  it('inclui credenciais para o navegador gravar o cookie de refresh', async () => {
    const { gateway, requests } = setup(() =>
      Response.json({ access_token: 'new-token', token_type: 'Bearer', expires_at: 1900000000 }),
    )
    await gateway.login({ email: 'pessoa@example.test', password: 'senha' })
    expect(requests[0].credentials).toBe('include')
  })

  it.each([
    [401, { kind: 'invalid_credentials' }],
    [422, { kind: 'validation' }],
    [503, { kind: 'unavailable' }],
    [500, { kind: 'unexpected' }],
    [404, { kind: 'unexpected' }],
  ])('mapeia %i', async (code, error) => {
    const { gateway } = setup(status(code))
    expect(await gateway.login({ email: 'a@b.c', password: 'x' })).toEqual({ ok: false, error })
  })

  it('mapeia 429 com Retry-After', async () => {
    const { gateway } = setup(status(429, { 'Retry-After': '17' }))
    expect(await gateway.login({ email: 'a@b.c', password: 'x' })).toEqual({
      ok: false,
      error: { kind: 'rate_limited', retryAfterSeconds: 17 },
    })
  })

  it('mapeia 429 sem Retry-After para 60 s', async () => {
    const { gateway } = setup(status(429))
    expect(await gateway.login({ email: 'a@b.c', password: 'x' })).toEqual({
      ok: false,
      error: { kind: 'rate_limited', retryAfterSeconds: 60 },
    })
  })

  it('mapeia falha de rede', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.login({ email: 'a@b.c', password: 'x' })).toEqual({
      ok: false,
      error: { kind: 'network' },
    })
  })

  it('mapeia corpo fora do esquema para unexpected', async () => {
    const { gateway } = setup(() => Response.json({ access_token: 1 }))
    expect(await gateway.login({ email: 'a@b.c', password: 'x' })).toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })
})

describe('httpIdentityGateway.logout', () => {
  it('revoga a sessão com o bearer', async () => {
    const { gateway, requests, onUnauthorized } = setup(() => new Response(null, { status: 204 }))
    expect(await gateway.logout()).toEqual({ ok: true, value: undefined })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe('http://api.test/api/v1/auth/logout')
    expect(requests[0].headers.get('Authorization')).toBe('Bearer secret-token')
    expect(requests[0].credentials).toBe('include')
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  it.each([
    [401, { kind: 'unauthorized' }],
    [500, { kind: 'unexpected' }],
    [503, { kind: 'unexpected' }],
  ])('mapeia %i', async (code, error) => {
    const { gateway, onUnauthorized } = setup(status(code))
    expect(await gateway.logout()).toEqual({ ok: false, error })
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  it('mapeia falha de rede', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.logout()).toEqual({ ok: false, error: { kind: 'network' } })
  })
})

describe('httpIdentityGateway.refresh', () => {
  const renewed = () =>
    Response.json({ access_token: 'renewed-token', token_type: 'Bearer', expires_at: 1900000900 })

  it('renova pelo cookie, sem Authorization e com credenciais incluídas', async () => {
    const { gateway, requests, onUnauthorized } = setup(renewed)
    expect(await gateway.refresh()).toEqual({
      ok: true,
      value: { accessToken: 'renewed-token', expiresAt: 1900000900 },
    })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe('http://api.test/api/v1/auth/refresh')
    expect(requests[0].headers.has('Authorization')).toBe(false)
    expect(requests[0].credentials).toBe('include')
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  it('chamadas simultâneas compartilham uma única requisição (token de uso único)', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const { gateway, requests } = setup(async () => {
      await gate
      return renewed()
    })
    const first = gateway.refresh()
    const second = gateway.refresh()
    release()
    const results = await Promise.all([first, second])
    expect(requests).toHaveLength(1)
    expect(results[0]).toEqual(results[1])

    await gateway.refresh()
    expect(requests).toHaveLength(2)
  })

  it('serializa a renovação entre abas pelo lock do navegador', async () => {
    const order: string[] = []
    const calls: string[] = []
    const lock: LockRunner = async (name, run) => {
      calls.push(name)
      order.push(`lock:${name}`)
      const result = await run()
      order.push('unlock')
      return result
    }
    const requests: Request[] = []
    const gateway = createHttpIdentityGateway({
      baseUrl: 'http://api.test',
      credentials: createCredentialStore(),
      onUnauthorized: async () => false,
      lock,
      fetch: (async (request: Request) => {
        requests.push(request)
        order.push('fetch')
        return renewed()
      }) as unknown as typeof fetch,
    })

    expect((await gateway.refresh()).ok).toBe(true)
    expect(calls).toHaveLength(1)
    expect(order).toEqual(['lock:fdc-admin-session-refresh', 'fetch', 'unlock'])
  })

  it('usa navigator.locks quando disponível', async () => {
    const request = vi.fn(async (_name: string, run: () => Promise<unknown>) => run())
    vi.stubGlobal('navigator', { locks: { request } })
    try {
      const { gateway } = setup(renewed)
      expect((await gateway.refresh()).ok).toBe(true)
      expect(request).toHaveBeenCalledWith('fdc-admin-session-refresh', expect.any(Function))
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it.each([
    [401, { kind: 'unauthorized' }],
    [403, { kind: 'forbidden' }],
    [500, { kind: 'unexpected' }],
  ])('mapeia %i', async (code, error) => {
    const { gateway, onUnauthorized } = setup(status(code))
    expect(await gateway.refresh()).toEqual({ ok: false, error })
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  it('mapeia falha de rede e corpo fora do esquema', async () => {
    const network = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await network.gateway.refresh()).toEqual({ ok: false, error: { kind: 'network' } })
    const invalid = setup(() => Response.json({ access_token: '' }))
    expect(await invalid.gateway.refresh()).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })
})

describe('httpIdentityGateway.getIdentity', () => {
  it('carrega e converte a identidade', async () => {
    const { gateway, requests } = setup(() => Response.json(identityDto))
    const result = await gateway.getIdentity()
    expect(result.ok && result.value.memberships[0].tenantId).toBe('tenant-a')
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe('http://api.test/api/v1/identity')
    expect(requests[0].headers.get('Authorization')).toBe('Bearer secret-token')
  })

  it.each([
    [401, { kind: 'unauthorized' }],
    [503, { kind: 'unavailable' }],
    [500, { kind: 'unexpected' }],
    [403, { kind: 'unexpected' }],
    [404, { kind: 'unexpected' }],
  ])('mapeia %i', async (code, error) => {
    const { gateway } = setup(status(code))
    expect(await gateway.getIdentity()).toEqual({ ok: false, error })
  })

  it('aciona onUnauthorized no 401', async () => {
    const { gateway, onUnauthorized } = setup(status(401))
    await gateway.getIdentity()
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('aceita a membership de gestor de produção (identidade v1.3.0)', async () => {
    const membership = {
      ...identityDto.memberships[0],
      is_owner: false,
      role: 'production_manager',
    }
    const { gateway } = setup(() => Response.json({ ...identityDto, memberships: [membership] }))
    const result = await gateway.getIdentity()
    expect(result.ok && result.value.memberships[0].role).toBe('production_manager')
  })

  it('mapeia corpo fora do esquema para unexpected', async () => {
    const { gateway } = setup(() =>
      Response.json({ ...identityDto, memberships: [{ tenant_id: 'x', role: 'god' }] }),
    )
    expect(await gateway.getIdentity()).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })

  it('mapeia JSON inválido para unexpected', async () => {
    const { gateway } = setup(
      () => new Response('not json', { headers: { 'Content-Type': 'application/json' } }),
    )
    expect(await gateway.getIdentity()).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })

  it('repassa o AbortSignal e mapeia o cancelamento para unexpected', async () => {
    const controller = new AbortController()
    const { gateway, requests } = setup(async (request) => {
      controller.abort()
      if (request.signal.aborted) throw new DOMException('Aborted', 'AbortError')
      return Response.json(identityDto)
    })
    expect(await gateway.getIdentity(controller.signal)).toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
    expect(requests[0].signal.aborted).toBe(true)
  })

  it('mapeia falha de rede', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.getIdentity()).toEqual({ ok: false, error: { kind: 'network' } })
  })
})

describe('httpIdentityGateway.selectTenant', () => {
  it('envia somente tenant_id e converte a identidade', async () => {
    const { gateway, requests } = setup(() =>
      Response.json({ ...identityDto, active_tenant_id: 'tenant-a' }),
    )
    const result = await gateway.selectTenant('tenant-a')
    expect(result.ok && result.value.activeTenantId).toBe('tenant-a')
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe('http://api.test/api/v1/identity/tenant')
    expect(requests[0].headers.get('Authorization')).toBe('Bearer secret-token')
    expect(await requests[0].json()).toEqual({ tenant_id: 'tenant-a' })
  })

  it.each([
    [401, { kind: 'unauthorized' }],
    [403, { kind: 'forbidden' }],
    [422, { kind: 'validation' }],
    [503, { kind: 'unavailable' }],
    [500, { kind: 'unexpected' }],
    [404, { kind: 'unexpected' }],
    [429, { kind: 'unexpected' }],
  ])('mapeia %i', async (code, error) => {
    const { gateway } = setup(status(code))
    expect(await gateway.selectTenant('tenant-a')).toEqual({ ok: false, error })
  })

  it('mapeia falha de rede', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.selectTenant('tenant-a')).toEqual({
      ok: false,
      error: { kind: 'network' },
    })
  })

  it('mapeia corpo fora do esquema para unexpected', async () => {
    const { gateway } = setup(() => Response.json({ id: 1 }))
    expect(await gateway.selectTenant('tenant-a')).toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })
})

describe('httpIdentityGateway.requestPasswordReset', () => {
  it('solicita sem Authorization e sem cookie', async () => {
    const { gateway, requests } = setup(() => new Response(null, { status: 202 }))
    const result = await gateway.requestPasswordReset('pessoa@example.test')
    expect(result).toEqual({ ok: true, value: undefined })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe('http://api.test/api/v1/auth/password-reset')
    expect(requests[0].headers.has('Authorization')).toBe(false)
    expect(requests[0].credentials).not.toBe('include')
    expect(await requests[0].json()).toEqual({ email: 'pessoa@example.test' })
  })

  it.each([
    [422, { kind: 'validation' }],
    [503, { kind: 'unavailable' }],
    [413, { kind: 'unexpected' }],
    [500, { kind: 'unexpected' }],
    [200, { kind: 'unexpected' }],
  ])('mapeia %i', async (code, error) => {
    const { gateway } = setup(status(code))
    expect(await gateway.requestPasswordReset('a@b.c')).toEqual({ ok: false, error })
  })

  it('mapeia 429 com Retry-After', async () => {
    const { gateway } = setup(status(429, { 'Retry-After': '42' }))
    expect(await gateway.requestPasswordReset('a@b.c')).toEqual({
      ok: false,
      error: { kind: 'rate_limited', retryAfterSeconds: 42 },
    })
  })

  it('mapeia falha de rede', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.requestPasswordReset('a@b.c')).toEqual({
      ok: false,
      error: { kind: 'network' },
    })
  })
})

describe('httpIdentityGateway.confirmPasswordReset', () => {
  const token = 'a'.repeat(64)

  it('confirma sem Authorization e não renova a sessão no 401', async () => {
    const { gateway, requests, onUnauthorized } = setup(() => new Response(null, { status: 204 }))
    const result = await gateway.confirmPasswordReset({ token, newPassword: 'nova-senha-forte' })
    expect(result).toEqual({ ok: true, value: undefined })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe('http://api.test/api/v1/auth/password-reset/confirm')
    expect(requests[0].headers.has('Authorization')).toBe(false)
    expect(await requests[0].json()).toEqual({ token, new_password: 'nova-senha-forte' })
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  it.each([
    [401, { kind: 'unauthorized' }],
    [422, { kind: 'validation' }],
    [503, { kind: 'unavailable' }],
    [500, { kind: 'unexpected' }],
    [200, { kind: 'unexpected' }],
  ])('mapeia %i', async (code, error) => {
    const { gateway, onUnauthorized } = setup(status(code))
    expect(await gateway.confirmPasswordReset({ token, newPassword: 'x' })).toEqual({
      ok: false,
      error,
    })
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  it('mapeia 429 com Retry-After', async () => {
    const { gateway } = setup(status(429, { 'Retry-After': '5' }))
    expect(await gateway.confirmPasswordReset({ token, newPassword: 'x' })).toEqual({
      ok: false,
      error: { kind: 'rate_limited', retryAfterSeconds: 5 },
    })
  })
})
