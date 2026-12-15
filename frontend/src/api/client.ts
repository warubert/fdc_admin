import createClient, { type Client, type Middleware } from 'openapi-fetch'
import type { CredentialStore } from '../identity/application/ports'
import type { paths as CatalogPaths } from './generated/catalog'
import type { paths as IdentityPaths } from './generated/identity'
import type { paths as InventoryPaths } from './generated/inventory'

function normalizeBaseUrl(baseUrl: string) {
  return baseUrl.replace(/\/+$/, '')
}

export function createApiClients(baseUrl: string, fetcher?: typeof fetch) {
  const options = { baseUrl: normalizeBaseUrl(baseUrl), ...(fetcher ? { fetch: fetcher } : {}) }

  return {
    identity: createClient<IdentityPaths>(options),
    catalog: createClient<CatalogPaths>(options),
    inventory: createClient<InventoryPaths>(options),
  }
}

/**
 * Origem da API. Precisa ser same-site com o Admin para o cookie HttpOnly de refresh ser
 * enviado (ADR-014): localmente, `localhost` nos dois lados (`127.0.0.1` é outro site).
 */
export function apiBaseUrl() {
  return process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3000'
}

export function createNextApiClients(fetcher?: typeof fetch) {
  return createApiClients(apiBaseUrl(), fetcher)
}

export const api = createNextApiClients()

export interface AuthorizedClientOptions {
  baseUrl: string
  credentials: CredentialStore
  /**
   * Chamado ao receber 401 em requisição autenticada, no máximo uma vez por token (chamadas
   * simultâneas compartilham o resultado). Resolve `true` quando a sessão foi renovada e o
   * `CredentialStore` já tem um novo token.
   */
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

/** Rotas cujo 401 não indica sessão a renovar. */
const AUTH_PATHS: ReadonlySet<string> = new Set(['/api/v1/auth/logout', '/api/v1/auth/refresh'])
/** Só consultas são repetidas depois da renovação; mutações devolvem o 401 original. */
const RETRYABLE_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD'])

/**
 * Cliente tipado que injeta o bearer do `CredentialStore` e trata 401 em um único ponto:
 * pede a renovação da sessão e repete uma vez as consultas com o novo token.
 * Não registra URL, cabeçalhos ou corpos.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export function createAuthorizedClient<Paths extends {}>({
  baseUrl,
  credentials,
  onUnauthorized,
  fetch: fetcher,
}: AuthorizedClientOptions): Client<Paths> {
  const client = createClient<Paths>({
    baseUrl: normalizeBaseUrl(baseUrl),
    ...(fetcher ? { fetch: fetcher } : {}),
  })
  // Renovação pedida para o último token rejeitado; novo token volta a pedir.
  let renewal: { token: string | null; result: Promise<boolean> } | null = null

  const renewFor = (token: string | null) => {
    if (renewal?.token !== token) renewal = { token, result: onUnauthorized() }
    return renewal.result
  }

  const middleware: Middleware = {
    onRequest({ request }) {
      const token = credentials.get()
      if (token) request.headers.set('Authorization', `Bearer ${token}`)
      return request
    },
    async onResponse({ request, response, schemaPath }) {
      if (response.status !== 401 || AUTH_PATHS.has(schemaPath)) return
      const sent = request.headers.get('Authorization')
      const current = credentials.get()
      // Outra chamada já renovou enquanto esta estava em voo: basta repetir.
      const renewed = current !== null && sent !== `Bearer ${current}` ? true : await renewFor(sent)
      const token = credentials.get()
      if (!renewed || !token || !RETRYABLE_METHODS.has(request.method)) return
      const retry = new Request(request)
      retry.headers.set('Authorization', `Bearer ${token}`)
      return (fetcher ?? globalThis.fetch)(retry)
    },
  }
  client.use(middleware)
  return client
}
