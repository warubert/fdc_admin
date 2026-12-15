import { describe, expect, it } from 'vitest'
import { tenantContextReset } from '../state/events'
import {
  buildIdentity,
  createFakeIdentityGateway,
  deferred,
  fail,
  FAKE_TOKEN,
  FAR_FUTURE,
  ok,
  twoTenantIdentity,
} from './testing/fakeIdentityGateway'
import { createRecordingStore, flushPromises } from './testing/recordingStore'
import type { Result } from './ports'
import type { Identity } from '../domain/types'
import { enterAfterLogin, handleForbidden, loadIdentity, login, selectTenant } from './thunks'

const PASSWORD = 'senha-super-secreta'
const credentials = { email: 'pessoa@example.test', password: PASSWORD }

describe('login', () => {
  it('guarda o token fora do estado, define expiresAt e entra na loja', async () => {
    const gateway = createFakeIdentityGateway()
    const { store, deps, actions, types } = createRecordingStore({ gateway })

    await store.dispatch(login(credentials))
    await flushPromises()

    expect(gateway.calls.login).toEqual([credentials])
    expect(deps.credentials.get()).toBe(FAKE_TOKEN)
    expect(store.getState().session).toMatchObject({
      status: 'authenticated',
      expiresAt: FAR_FUTURE,
    })
    expect(types()).toContain(enterAfterLogin.pending.type)
    expect(JSON.stringify(actions)).not.toContain(PASSWORD)
    expect(JSON.stringify(actions)).not.toContain(FAKE_TOKEN)
    expect(JSON.stringify(store.getState())).not.toContain(FAKE_TOKEN)
    expect(JSON.stringify(store.getState())).not.toContain(PASSWORD)
  })

  it('falha sem guardar token nem entrar', async () => {
    const gateway = createFakeIdentityGateway({ login: fail({ kind: 'invalid_credentials' }) })
    const { store, deps, actions, types } = createRecordingStore({ gateway })

    const result = await store.dispatch(login(credentials))

    expect(login.rejected.match(result)).toBe(true)
    expect(deps.credentials.get()).toBeNull()
    expect(types()).not.toContain(enterAfterLogin.pending.type)
    expect(JSON.stringify(actions)).not.toContain(PASSWORD)
  })
})

describe('enterAfterLogin', () => {
  it('grava a identidade antes da seleção automática e seleciona uma única vez', async () => {
    const single = buildIdentity()
    const gateway = createFakeIdentityGateway({ getIdentity: ok(single) })
    const { store } = createRecordingStore({ gateway })
    let identityAtSelection: Identity | null = null
    gateway.respond('selectTenant', (tenantId) => {
      identityAtSelection = store.getState().identity.identity
      return ok({ ...single, activeTenantId: tenantId })
    })

    await store.dispatch(enterAfterLogin())

    expect(identityAtSelection).toEqual(single)
    expect(gateway.calls.selectTenant.map((call) => call.tenantId)).toEqual(['tenant-a'])
    expect(store.getState().identity.identity?.activeTenantId).toBe('tenant-a')
    expect(store.getState().identity.autoSelectAttempted).toBe(true)
  })

  it('não repete a seleção automática depois de uma falha', async () => {
    const gateway = createFakeIdentityGateway({
      getIdentity: ok(buildIdentity()),
      selectTenant: fail({ kind: 'unavailable' }),
    })
    const { store } = createRecordingStore({ gateway })

    await store.dispatch(enterAfterLogin())
    await store.dispatch(enterAfterLogin())

    expect(gateway.calls.selectTenant).toHaveLength(1)
    expect(store.getState().identity.identity).not.toBeNull()
    expect(store.getState().identity.tenantSwitch.status).toBe('failed')
  })

  it.each([
    ['active', buildIdentity({ activeTenantId: 'tenant-a' })],
    ['choose', twoTenantIdentity()],
    ['none', buildIdentity({ memberships: [] })],
  ])('com %s não seleciona nada', async (_kind, identity) => {
    const gateway = createFakeIdentityGateway({ getIdentity: ok(identity) })
    const { store } = createRecordingStore({ gateway })

    await store.dispatch(enterAfterLogin())

    expect(gateway.calls.selectTenant).toHaveLength(0)
    expect(store.getState().identity.identity).toEqual(identity)
  })

  it('não seleciona quando a identidade não carrega', async () => {
    const gateway = createFakeIdentityGateway({ getIdentity: fail({ kind: 'network' }) })
    const { store } = createRecordingStore({ gateway })

    await store.dispatch(enterAfterLogin())

    expect(gateway.calls.selectTenant).toHaveLength(0)
    expect(store.getState().identity.status).toBe('failed')
  })
})

describe('loadIdentity', () => {
  it('só carrega, sem disparar a seleção de loja', async () => {
    const gateway = createFakeIdentityGateway({ getIdentity: ok(buildIdentity()) })
    const { store } = createRecordingStore({ gateway })

    await store.dispatch(loadIdentity())

    expect(gateway.calls.selectTenant).toHaveLength(0)
    expect(store.getState().identity.status).toBe('ready')
  })

  it('usa o sinal do RequestScope', async () => {
    const gateway = createFakeIdentityGateway()
    const { store, deps } = createRecordingStore({ gateway })
    await store.dispatch(loadIdentity())
    expect(gateway.calls.getIdentity[0]).toBe(deps.requestScope.signal())
  })

  it.each<[string, Result<Identity>]>([
    ['sucesso', ok(buildIdentity())],
    ['falha', fail({ kind: 'network' })],
    ['cancelamento', fail({ kind: 'unexpected' })],
  ])('descarta %s quando a versão de contexto mudou', async (_name, response) => {
    const pending = deferred<Result<Identity>>()
    const gateway = createFakeIdentityGateway({ getIdentity: () => pending.promise })
    const { store, deps } = createRecordingStore({ gateway })

    const request = store.dispatch(loadIdentity())
    deps.requestScope.abortAll()
    store.dispatch(tenantContextReset({ reason: 'lost' }))
    const before = store.getState().identity
    pending.resolve(response)
    await request

    expect(store.getState().identity).toEqual(before)
  })
})

describe('handleForbidden', () => {
  it('recarrega a identidade como recarga e ignora chamadas repetidas', async () => {
    const pending = deferred<Result<Identity>>()
    const identity = buildIdentity({ activeTenantId: 'tenant-a' })
    const gateway = createFakeIdentityGateway({ getIdentity: ok(identity) })
    const { store } = createRecordingStore({ gateway })
    await store.dispatch(loadIdentity())
    gateway.respond('getIdentity', () => pending.promise)

    const first = store.dispatch(handleForbidden())
    expect(store.getState().identity).toMatchObject({ status: 'ready', refreshing: true })
    const second = store.dispatch(handleForbidden())
    pending.resolve(ok(identity))
    await Promise.all([first, second])

    expect(gateway.calls.getIdentity).toHaveLength(2)
    expect(store.getState().identity).toMatchObject({ status: 'ready', refreshing: false })
  })
})

describe('selectTenant (básico)', () => {
  it('rejeita localmente uma loja fora das memberships', async () => {
    const gateway = createFakeIdentityGateway({ getIdentity: ok(twoTenantIdentity()) })
    const { store } = createRecordingStore({ gateway })
    await store.dispatch(loadIdentity())
    const before = store.getState()

    const result = await store.dispatch(selectTenant({ tenantId: 'tenant-x' }))

    expect(selectTenant.rejected.match(result)).toBe(true)
    expect(gateway.calls.selectTenant).toHaveLength(0)
    expect(store.getState()).toEqual(before)
  })

  it('rejeita localmente a loja que já está ativa', async () => {
    const gateway = createFakeIdentityGateway({ getIdentity: ok(twoTenantIdentity('tenant-a')) })
    const { store } = createRecordingStore({ gateway })
    await store.dispatch(loadIdentity())
    const before = store.getState()

    const result = await store.dispatch(selectTenant({ tenantId: 'tenant-a' }))

    expect(selectTenant.rejected.match(result)).toBe(true)
    expect(gateway.calls.selectTenant).toHaveLength(0)
    expect(store.getState()).toEqual(before)
  })

  it('seleciona uma loja das memberships', async () => {
    const gateway = createFakeIdentityGateway({ getIdentity: ok(twoTenantIdentity()) })
    gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    const { store } = createRecordingStore({ gateway })
    await store.dispatch(loadIdentity())

    await store.dispatch(selectTenant({ tenantId: 'tenant-b' }))

    expect(gateway.calls.selectTenant.map((call) => call.tenantId)).toEqual(['tenant-b'])
    expect(store.getState().identity.identity?.activeTenantId).toBe('tenant-b')
  })
})
