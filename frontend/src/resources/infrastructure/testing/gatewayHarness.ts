// Apenas para testes: fetch falso com registro de requisições para os gateways HTTP.
import { afterEach, beforeEach, expect, vi } from 'vitest'
import { createCredentialStore } from '../../../identity/application/credentials'
import type { CredentialStore } from '../../../identity/application/ports'

export type Responder = (request: Request) => Response | Promise<Response>

export const errorBody = { error: { code: 'code', message: 'mensagem do servidor' } }
export const BASE = 'http://api.test/api/v1/admin/resources'

export interface HttpOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch: typeof fetch
}

export function setupGateway<G>(
  create: (options: HttpOptions) => G,
  responder: Responder,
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
  return { gateway, requests, credentials }
}

/** Resposta com o corpo de erro padrão do servidor para o status. */
export const status = (code: number) => () => Response.json(errorBody, { status: code })

export const conflict = (code: unknown) => () =>
  Response.json({ error: { code, message: 'mensagem do servidor' } }, { status: 409 })

/** Nenhum `console` pode ser chamado durante os testes de gateway (nada é registrado em log). */
export function expectNoConsole() {
  let spies: ReturnType<typeof vi.spyOn>[] = []
  beforeEach(() => {
    spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => {}),
    )
  })
  afterEach(() => {
    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled()
      spy.mockRestore()
    }
  })
}
