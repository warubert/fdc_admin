import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import { createHttpTeamGateway } from './httpTeamGateway'

type Responder = (request: Request) => Response | Promise<Response>

const BASE = 'http://api.test/api/v1/identity'
const errorBody = { error: { code: 'code', message: 'mensagem do servidor' } }
const dto = {
  user_id: '00000000-0000-0000-0000-000000000001',
  email: 'a@example.test',
  is_owner: true,
  role: 'owner',
  permissions: ['team.read', 'team.manage'],
}

function setup(responder: Responder) {
  const requests: Request[] = []
  const credentials = createCredentialStore()
  credentials.set('secret-token')
  const onUnauthorized = vi.fn(async () => true)
  const fetcher = vi.fn(async (request: Request) => {
    requests.push(request.clone())
    return responder(request)
  }) as unknown as typeof fetch
  const gateway = createHttpTeamGateway({
    baseUrl: 'http://api.test/',
    credentials,
    onUnauthorized,
    fetch: fetcher,
  })
  return { gateway, requests, onUnauthorized }
}

const status = (code: number) => () =>
  code === 204 ? new Response(null, { status: 204 }) : Response.json(errorBody, { status: code })

const failed = (kind: string) => ({ ok: false, error: { kind } })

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

describe('httpTeamGateway.list', () => {
  it('consulta a equipe e traduz os membros na ordem do servidor', async () => {
    const second = { ...dto, user_id: 'u2', email: 'b@example.test', is_owner: false }
    const { gateway, requests } = setup(() =>
      Response.json([dto, { ...second, role: 'auditor', permissions: ['audit.read'] }]),
    )
    expect(await gateway.list()).toEqual({
      ok: true,
      value: [
        {
          userId: dto.user_id,
          email: 'a@example.test',
          isOwner: true,
          role: 'owner',
          permissions: ['team.read', 'team.manage'],
        },
        {
          userId: 'u2',
          email: 'b@example.test',
          isOwner: false,
          role: 'auditor',
          permissions: ['audit.read'],
        },
      ],
    })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(`${BASE}/team`)
    expect(requests[0].headers.get('Authorization')).toBe('Bearer secret-token')
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [503, 'unavailable'],
    [429, 'unexpected'],
    [500, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    const { gateway } = setup(status(code))
    expect(await gateway.list()).toEqual(failed(kind))
  })

  it.each([
    ['objeto em vez de lista', { items: [] }],
    ['sem e-mail', [{ ...dto, email: undefined }]],
    ['sem id', [{ ...dto, user_id: undefined }]],
    ['is_owner não booleano', [{ ...dto, is_owner: 'sim' }]],
    ['papel desconhecido', [{ ...dto, role: 'production_manager' }]],
    ['permissão não textual', [{ ...dto, permissions: [1] }]],
    ['sem permissões', [{ ...dto, permissions: undefined }]],
  ])('corpo inválido (%s) vira unexpected', async (_, body) => {
    const { gateway } = setup(() => Response.json(body))
    expect(await gateway.list()).toEqual(failed('unexpected'))
  })

  it('falha de rede vira network', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.list()).toEqual(failed('network'))
  })
})

describe('httpTeamGateway.changeRole', () => {
  it('envia o papel por PUT e aceita 204', async () => {
    const { gateway, requests } = setup(status(204))
    expect(await gateway.changeRole('u2', 'auditor')).toEqual({ ok: true, value: undefined })
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(`${BASE}/team/u2/role`)
    expect(await requests[0].json()).toEqual({ role: 'auditor' })
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not_found'],
    [422, 'validation'],
    [429, 'unexpected'],
    [500, 'unexpected'],
  ])('mapeia %i sem repetir', async (code, kind) => {
    const { gateway, requests } = setup(status(code))
    expect(await gateway.changeRole('u2', 'auditor')).toEqual(failed(kind))
    expect(requests).toHaveLength(1)
  })
})

describe('httpTeamGateway.invite', () => {
  const input = { email: 'novo@example.test', role: 'inventory_manager' } as const

  it('envia o convite por POST e traduz o 202', async () => {
    const { gateway, requests } = setup(() =>
      Response.json({ id: 'inv-1', expires_at: 1_800_000_000 }, { status: 202 }),
    )
    expect(await gateway.invite(input)).toEqual({
      ok: true,
      value: { id: 'inv-1', expiresAt: 1_800_000_000 },
    })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(`${BASE}/invitations`)
    expect(await requests[0].json()).toEqual(input)
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [409, 'conflict'],
    [422, 'validation'],
    [503, 'unavailable'],
    [429, 'unexpected'],
    [500, 'unexpected'],
  ])('mapeia %i sem repetir', async (code, kind) => {
    const { gateway, requests } = setup(status(code))
    expect(await gateway.invite(input)).toEqual(failed(kind))
    expect(requests).toHaveLength(1)
  })

  it.each([
    ['sem id', { expires_at: 1 }],
    ['expiração textual', { id: 'x', expires_at: 'amanhã' }],
  ])('202 com corpo inválido (%s) vira unexpected', async (_, body) => {
    const { gateway } = setup(() => Response.json(body, { status: 202 }))
    expect(await gateway.invite(input)).toEqual(failed('unexpected'))
  })

  it('falha de rede vira network', async () => {
    const { gateway, requests } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.invite(input)).toEqual(failed('network'))
    expect(requests).toHaveLength(1)
  })
})

describe('httpTeamGateway.remove', () => {
  it('remove por DELETE e aceita 204', async () => {
    const { gateway, requests } = setup(status(204))
    expect(await gateway.remove('u2')).toEqual({ ok: true, value: undefined })
    expect(requests[0].method).toBe('DELETE')
    expect(requests[0].url).toBe(`${BASE}/team/u2`)
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'unexpected'],
    [429, 'unexpected'],
    [500, 'unexpected'],
  ])('mapeia %i sem repetir', async (code, kind) => {
    const { gateway, requests } = setup(status(code))
    expect(await gateway.remove('u2')).toEqual(failed(kind))
    expect(requests).toHaveLength(1)
  })
})
