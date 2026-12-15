import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeStore } from '../../store/store'
import { sessionEnded } from '../state/events'
import { createFakeIdentityGateway, fail, FAKE_TOKEN, ok } from './testing/fakeIdentityGateway'
import { createRecordingStore, flushPromises } from './testing/recordingStore'
import type { Result } from './ports'
import { endSession, login, logout } from './thunks'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const credentials = { email: 'pessoa@example.test', password: 'senha' }

async function signedIn(logoutResult: Result<void> = ok(undefined)) {
  const gateway = createFakeIdentityGateway({ logout: logoutResult })
  const recording = createRecordingStore({ gateway })
  await recording.store.dispatch(login(credentials))
  await flushPromises()
  const abortAll = vi.spyOn(recording.deps.requestScope, 'abortAll')
  return { ...recording, gateway, abortAll }
}

const endedReasons = (actions: { type: string; payload?: unknown }[]) =>
  actions
    .filter((action) => sessionEnded.match(action))
    .map((action) => (action.payload as { reason: string }).reason)

describe('logout', () => {
  it.each<[string, Result<void>, string]>([
    ['204', ok(undefined), 'logout'],
    ['401', fail({ kind: 'unauthorized' }), 'logout'],
    ['falha de rede', fail({ kind: 'network' }), 'logout_unconfirmed'],
    ['erro inesperado', fail({ kind: 'unexpected' }), 'logout_unconfirmed'],
  ])('com %s encerra a sessão', async (_name, result, reason) => {
    const { store, deps, gateway, actions, abortAll } = await signedIn(result)
    expect(deps.credentials.get()).toBe(FAKE_TOKEN)

    await store.dispatch(logout())

    expect(gateway.calls.logout).toBe(1)
    expect(deps.credentials.get()).toBeNull()
    expect(abortAll).toHaveBeenCalled()
    expect(endedReasons(actions)).toEqual([reason])
    expect(store.getState().session).toMatchObject({ status: 'anonymous', endReason: reason })
  })
})

describe('endSession', () => {
  it.each(['expired', 'revoked'] as const)('encerra com %s', async (reason) => {
    const { store, deps, actions, abortAll } = await signedIn()

    store.dispatch(endSession({ reason }))

    expect(deps.credentials.get()).toBeNull()
    expect(abortAll).toHaveBeenCalled()
    expect(endedReasons(actions)).toEqual([reason])
    expect(store.getState().session).toMatchObject({ status: 'anonymous', endReason: reason })
  })

  it('não sobrescreve um encerramento anterior', async () => {
    const { store, actions } = await signedIn()
    await store.dispatch(logout())

    store.dispatch(endSession({ reason: 'revoked' }))

    expect(endedReasons(actions)).toEqual(['logout'])
    expect(store.getState().session.endReason).toBe('logout')
  })
})

describe('makeStore: 401 em requisição autenticada', () => {
  it('encerra a sessão como revogada', async () => {
    const fetcher = vi.fn(async (request: Request) => {
      if (request.url.endsWith('/api/v1/auth/login')) {
        return Response.json({ access_token: 't', token_type: 'Bearer', expires_at: 4102444800 })
      }
      return Response.json({ error: { code: 'unauthorized', message: 'x' } }, { status: 401 })
    })
    vi.stubGlobal('fetch', fetcher)
    const store = makeStore()

    await store.dispatch(login(credentials))
    await flushPromises()
    await flushPromises()

    expect(store.getState().session).toMatchObject({ status: 'anonymous', endReason: 'revoked' })
  })
})
