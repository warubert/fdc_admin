import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadIdentity, login } from '../identity/application/thunks'
import type { IdentityGateway } from '../identity/application/ports'
import { useAppStore } from './hooks'
import { makeStore } from './store'
import StoreProvider from './StoreProvider'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function minimalGateway(): IdentityGateway {
  return {
    login: async () => ({ ok: false, error: { kind: 'unexpected' } }),
    logout: async () => ({ ok: true, value: undefined }),
    refresh: async () => ({ ok: false, error: { kind: 'unauthorized' } }),
    getIdentity: async () => ({
      ok: true,
      value: {
        user: { id: 'user-1', email: 'pessoa@example.test' },
        memberships: [],
        activeTenantId: null,
      },
    }),
    selectTenant: async () => ({ ok: false, error: { kind: 'unexpected' } }),
  }
}

describe('Redux store', () => {
  it('creates an independent store on each call', () => {
    const first = makeStore()
    const second = makeStore()

    expect(first).not.toBe(second)
    expect(Object.keys(first.getState()).sort()).toEqual(['identity', 'session'])
  })

  it('registers the session and identity slices', () => {
    const state = makeStore().getState()
    expect(state.session.status).toBe('anonymous')
    expect(state.identity.status).toBe('idle')
  })

  it('does not warn about an invalid root reducer', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    makeStore()

    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
  })

  it('passes injected dependencies to thunks as extraArgument', async () => {
    const gateway = minimalGateway()
    const getIdentity = vi.spyOn(gateway, 'getIdentity')
    const store = makeStore({ gateway })

    await store.dispatch(loadIdentity())

    expect(getIdentity).toHaveBeenCalledTimes(1)
    expect(store.getState().identity.identity?.user.email).toBe('pessoa@example.test')
  })

  it('creates fresh dependencies for each store', async () => {
    const first = makeStore({ gateway: minimalGateway() })
    const second = makeStore()
    await first.dispatch(loadIdentity())
    expect(second.getState().identity.identity).toBeNull()
  })

  it('ao receber 401, renova pelo cookie e repete a consulta com o novo token', async () => {
    const calls = stubApi({ refresh: 200 })
    const store = makeStore()

    await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(store.getState().session).toMatchObject({
      status: 'authenticated',
      expiresAt: EXPIRES_AT + 900,
    })
    expect(store.getState().identity.status).toBe('ready')
    expect(calls).toEqual([
      '/api/v1/auth/login',
      '/api/v1/identity Bearer old-token',
      '/api/v1/auth/refresh',
      '/api/v1/identity Bearer new-token',
    ])
  })

  it('ao receber 401 sem renovação possível, encerra a sessão como revogada', async () => {
    stubApi({ refresh: 401 })
    const store = makeStore()

    await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(store.getState().session).toMatchObject({ status: 'anonymous', endReason: 'revoked' })
  })

  it('provides the store to client components', () => {
    function StoreConsumer() {
      const store = useAppStore()
      return createElement('p', null, store.getState().session.status)
    }

    const markup = renderToStaticMarkup(
      createElement(StoreProvider, null, createElement(StoreConsumer)),
    )

    expect(markup).toBe('<p>anonymous</p>')
  })
})

const EXPIRES_AT = 4_102_444_800

/** API falsa: o token antigo recebe 401 em /identity; refresh devolve `new-token`. */
function stubApi({ refresh }: { refresh: 200 | 401 }) {
  const calls: string[] = []
  const error = { error: { code: 'unauthenticated', message: 'x' } }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const path = new URL(request.url).pathname
      const auth = request.headers.get('Authorization')
      calls.push(auth ? `${path} ${auth}` : path)
      if (path === '/api/v1/auth/login') {
        return Response.json({
          access_token: 'old-token',
          token_type: 'Bearer',
          expires_at: EXPIRES_AT,
        })
      }
      if (path === '/api/v1/auth/refresh') {
        return refresh === 200
          ? Response.json({
              access_token: 'new-token',
              token_type: 'Bearer',
              expires_at: EXPIRES_AT + 900,
            })
          : Response.json(error, { status: 401 })
      }
      if (path === '/api/v1/identity' && auth === 'Bearer new-token') {
        return Response.json({
          id: 'u',
          email: 'e@x.test',
          memberships: [],
          active_tenant_id: null,
        })
      }
      return Response.json(error, { status: 401 })
    }),
  )
  return calls
}
