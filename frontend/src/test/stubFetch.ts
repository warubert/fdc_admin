// Apenas para testes: `fetch` falso que registra as requisições e responde em sequência.
import { createCredentialStore } from '../identity/application/credentials'

export interface StubReply {
  status?: number
  body?: unknown
  blob?: Blob
  headers?: Record<string, string>
}

export interface SentRequest {
  method: string
  /** Caminho com a query. */
  path: string
  headers: Headers
  text: string
}

export function stubFetch(...replies: (StubReply | Error)[]) {
  const sent: SentRequest[] = []
  const queue = [...replies]
  const fetcher = async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(input, init)
    const url = new URL(request.url)
    sent.push({
      method: request.method,
      path: url.pathname + url.search,
      headers: request.headers,
      text: request.body ? await request.clone().text() : '',
    })
    const reply = queue.length > 1 ? queue.shift()! : queue[0]
    if (reply instanceof Error) throw reply
    const { status = 200, body, blob, headers } = reply
    if (status === 204) return new Response(null, { status })
    if (blob) return new Response(blob, { status, headers })
    return new Response(body === undefined ? '' : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', ...headers },
    })
  }
  const credentials = createCredentialStore()
  credentials.set('token-de-teste')
  return {
    sent,
    options: {
      baseUrl: 'http://api.test',
      credentials,
      onUnauthorized: async () => false,
      fetch: fetcher as typeof fetch,
    },
  }
}
