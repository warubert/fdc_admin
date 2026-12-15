import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../state/events'
import type { IdentityError } from '../domain/types'
import {
  buildIdentity,
  createFakeIdentityGateway,
  deferred,
  fail,
  FAKE_TOKEN,
  FAR_FUTURE,
  ok,
  RENEWED_TOKEN,
} from './testing/fakeIdentityGateway'
import { createRecordingStore, flushPromises } from './testing/recordingStore'
import type { LoginSuccess, Result } from './ports'
import { login, logout, renewSession, restoreSession } from './thunks'

const credentials = { email: 'pessoa@example.test', password: 'senha' }
const RENEWED_AT = FAR_FUTURE + 900
const renewed = ok<LoginSuccess>({ accessToken: RENEWED_TOKEN, expiresAt: RENEWED_AT })

describe('restoreSession (recarga da página)', () => {
  it('com cookie de refresh válido, restaura a sessão e entra na loja', async () => {
    const gateway = createFakeIdentityGateway({
      refresh: renewed,
      getIdentity: ok(buildIdentity({ activeTenantId: 'tenant-a' })),
    })
    const { store, deps } = createRecordingStore({ gateway })
    expect(store.getState().session).toMatchObject({ status: 'anonymous', restore: 'pending' })

    await store.dispatch(restoreSession())
    await flushPromises()

    expect(deps.credentials.get()).toBe(RENEWED_TOKEN)
    expect(store.getState().session).toMatchObject({
      status: 'authenticated',
      expiresAt: RENEWED_AT,
      restore: 'done',
      endReason: null,
    })
    expect(gateway.calls.getIdentity).toHaveLength(1)
    expect(store.getState().identity.identity?.activeTenantId).toBe('tenant-a')
  })

  it.each<[string, IdentityError]>([
    ['sem cookie', { kind: 'unauthorized' }],
    ['origem recusada', { kind: 'forbidden' }],
    ['falha de rede', { kind: 'network' }],
  ])('%s: segue anônima, sem motivo de encerramento', async (_name, error) => {
    const gateway = createFakeIdentityGateway({ refresh: fail(error) })
    const { store, deps } = createRecordingStore({ gateway })

    await store.dispatch(restoreSession())
    await flushPromises()

    expect(deps.credentials.get()).toBeNull()
    expect(store.getState().session).toMatchObject({
      status: 'anonymous',
      restore: 'done',
      endReason: null,
    })
    expect(gateway.calls.getIdentity).toHaveLength(0)
  })

  it('é tentada uma única vez, mesmo com despachos simultâneos', async () => {
    const pending = deferred<Result<LoginSuccess>>()
    const gateway = createFakeIdentityGateway({ refresh: () => pending.promise })
    const { store } = createRecordingStore({ gateway })

    const first = store.dispatch(restoreSession())
    const second = store.dispatch(restoreSession())
    expect(store.getState().session.restore).toBe('running')
    pending.resolve(renewed)
    await Promise.all([first, second])
    await store.dispatch(restoreSession())

    expect(gateway.calls.refresh).toBe(1)
  })

  it('não é tentada depois de um login nem depois de encerrar a sessão', async () => {
    const gateway = createFakeIdentityGateway({ refresh: renewed })
    const { store } = createRecordingStore({ gateway })

    await store.dispatch(login(credentials))
    await flushPromises()
    await store.dispatch(restoreSession())
    await store.dispatch(logout())
    await store.dispatch(restoreSession())

    expect(gateway.calls.refresh).toBe(0)
    expect(store.getState().session).toMatchObject({ status: 'anonymous', restore: 'done' })
  })
})

async function signedIn(refresh: Result<LoginSuccess> | (() => Promise<Result<LoginSuccess>>)) {
  const gateway = createFakeIdentityGateway({ refresh })
  const recording = createRecordingStore({ gateway })
  await recording.store.dispatch(login(credentials))
  await flushPromises()
  recording.actions.length = 0
  return { ...recording, gateway }
}

describe('renewSession', () => {
  it('renova o token sem tocar na loja ativa', async () => {
    const { store, deps, types } = await signedIn(renewed)
    const identityBefore = store.getState().identity

    const outcome = await store.dispatch(renewSession({ reason: 'expired' }))

    expect(outcome).toBe('renewed')
    expect(deps.credentials.get()).toBe(RENEWED_TOKEN)
    expect(store.getState().session).toMatchObject({
      status: 'authenticated',
      expiresAt: RENEWED_AT,
    })
    expect(store.getState().identity).toBe(identityBefore)
    expect(types()).not.toContain(tenantContextReset.type)
  })

  it.each<[IdentityError, 'expired' | 'revoked']>([
    [{ kind: 'unauthorized' }, 'expired'],
    [{ kind: 'forbidden' }, 'revoked'],
  ])('com %o encerra a sessão pelo motivo informado', async (error, reason) => {
    const { store, deps, actions } = await signedIn(fail(error))

    const outcome = await store.dispatch(renewSession({ reason }))

    expect(outcome).toBe('ended')
    expect(deps.credentials.get()).toBeNull()
    expect(actions.filter((action) => sessionEnded.match(action))).toHaveLength(1)
    expect(store.getState().session).toMatchObject({ status: 'anonymous', endReason: reason })
  })

  it.each<IdentityError>([{ kind: 'network' }, { kind: 'unexpected' }, { kind: 'unavailable' }])(
    'com falha transitória (%o) mantém a sessão e pede nova tentativa',
    async (error) => {
      const { store, deps } = await signedIn(fail(error))

      expect(await store.dispatch(renewSession({ reason: 'expired' }))).toBe('retry')
      expect(deps.credentials.get()).toBe(FAKE_TOKEN)
      expect(store.getState().session.status).toBe('authenticated')
    },
  )

  it('sem sessão autenticada não chama a API', async () => {
    const gateway = createFakeIdentityGateway({ refresh: renewed })
    const { store } = createRecordingStore({ gateway })

    expect(await store.dispatch(renewSession({ reason: 'revoked' }))).toBe('ended')
    expect(gateway.calls.refresh).toBe(0)
  })

  it('descarta a renovação concluída depois do logout', async () => {
    const pending = deferred<Result<LoginSuccess>>()
    const { store, deps } = await signedIn(() => pending.promise)

    const renewal = store.dispatch(renewSession({ reason: 'expired' }))
    await store.dispatch(logout())
    pending.resolve(renewed)

    expect(await renewal).toBe('ended')
    expect(deps.credentials.get()).toBeNull()
    expect(store.getState().session).toMatchObject({ status: 'anonymous', endReason: 'logout' })
  })
})
