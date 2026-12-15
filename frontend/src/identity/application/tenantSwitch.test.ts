import { describe, expect, it, vi } from 'vitest'
import { sessionEnded, tenantContextReset } from '../state/events'
import type { Identity } from '../domain/types'
import {
  buildIdentity,
  createFakeIdentityGateway,
  deferred,
  fail,
  ok,
  twoTenantIdentity,
} from './testing/fakeIdentityGateway'
import { createRecordingStore } from './testing/recordingStore'
import type { Result } from './ports'
import { endSession, handleForbidden, login, selectTenant } from './thunks'

async function activeIn(tenantId: string | null = 'tenant-a') {
  const gateway = createFakeIdentityGateway({ getIdentity: ok(twoTenantIdentity(tenantId)) })
  const recording = createRecordingStore({ gateway })
  await recording.store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
  await vi.waitFor(() => expect(recording.store.getState().identity.status).toBe('ready'))
  return { ...recording, gateway }
}

describe('selectTenant na troca de loja', () => {
  it('descarta o contexto anterior antes de chamar o gateway', async () => {
    const { store, deps, gateway, actions } = await activeIn()
    const abortAll = vi.spyOn(deps.requestScope, 'abortAll')
    const signalBefore = deps.requestScope.signal()
    let resetBeforeCall = false
    let abortedBeforeCall = false
    gateway.respond('selectTenant', (tenantId) => {
      resetBeforeCall = actions.some(
        (action) => tenantContextReset.match(action) && action.payload.reason === 'switch',
      )
      abortedBeforeCall = abortAll.mock.calls.length > 0
      return ok(twoTenantIdentity(tenantId))
    })

    await store.dispatch(selectTenant({ tenantId: 'tenant-b' }))

    expect(resetBeforeCall).toBe(true)
    expect(abortedBeforeCall).toBe(true)
    expect(signalBefore.aborted).toBe(true)
    expect(gateway.calls.selectTenant[0].signal?.aborted).toBe(false)
    expect(store.getState().identity.identity?.activeTenantId).toBe('tenant-b')
    expect(store.getState().identity.tenantContextVersion).toBe(1)
  })

  it('forbidden: perde a loja ativa, reinicia o contexto e recarrega a identidade', async () => {
    const { store, gateway, actions } = await activeIn()
    gateway.respond('selectTenant', fail({ kind: 'forbidden' }))
    gateway.respond('getIdentity', ok(twoTenantIdentity(null)))

    await store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    await vi.waitFor(() => expect(store.getState().identity.refreshing).toBe(false))

    const resets = actions
      .filter((action) => tenantContextReset.match(action))
      .map((action) => (action.payload as { reason: string }).reason)
    expect(resets).toEqual(['switch', 'lost'])
    expect(gateway.calls.getIdentity).toHaveLength(2)
    expect(store.getState().identity.identity?.activeTenantId).toBeNull()
    expect(store.getState().identity.tenantSwitch).toMatchObject({
      status: 'failed',
      error: { kind: 'forbidden' },
    })
  })

  it('forbidden: permanece sem loja ativa mesmo se a recarga devolver a loja anterior', async () => {
    const { store, gateway } = await activeIn()
    gateway.respond('selectTenant', fail({ kind: 'forbidden' }))
    // O backend não altera a sessão no 403: a loja anterior continua ativa no servidor.
    gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))

    await store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    await vi.waitFor(() => expect(store.getState().identity.refreshing).toBe(false))

    expect(gateway.calls.getIdentity).toHaveLength(2)
    expect(store.getState().identity.identity?.activeTenantId).toBeNull()
    expect(store.getState().identity.tenantSwitch).toMatchObject({
      status: 'failed',
      error: { kind: 'forbidden' },
    })
  })

  it.each(['network', 'unavailable', 'unexpected'] as const)(
    '%s: falha sem reaproveitar a loja anterior',
    async (kind) => {
      const { store, gateway } = await activeIn()
      gateway.respond('selectTenant', fail({ kind }))

      await store.dispatch(selectTenant({ tenantId: 'tenant-b' }))

      expect(store.getState().identity.identity?.activeTenantId).toBeNull()
      expect(store.getState().identity.tenantSwitch).toMatchObject({
        status: 'failed',
        error: { kind },
      })
      expect(gateway.calls.getIdentity).toHaveLength(1)
    },
  )

  it.each<[string, Result<Identity>]>([
    ['sucesso', ok(twoTenantIdentity('tenant-b'))],
    ['falha', fail({ kind: 'unauthorized' })],
  ])('descarta %s quando a sessão terminou durante a troca', async (_name, response) => {
    const { store, gateway } = await activeIn()
    const pending = deferred<Result<Identity>>()
    gateway.respond('selectTenant', () => pending.promise)

    const request = store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    store.dispatch(endSession({ reason: 'revoked' }))
    const afterEnd = store.getState()
    pending.resolve(response)
    await request

    expect(store.getState()).toEqual(afterEnd)
    expect(store.getState().identity.identity).toBeNull()
    expect(store.getState().identity.tenantSwitch.status).toBe('idle')
  })

  it('permite uma única troca por vez', async () => {
    const { store, gateway } = await activeIn()
    const pending = deferred<Result<Identity>>()
    gateway.respond('selectTenant', () => pending.promise)

    const first = store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    const second = await store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(ok(twoTenantIdentity('tenant-b')))
    await first

    expect(selectTenant.rejected.match(second) && second.meta.condition).toBe(true)
    expect(gateway.calls.selectTenant).toHaveLength(1)
  })

  it('cancela uma recarga de identidade em andamento', async () => {
    const { store, gateway } = await activeIn()
    const staleRefresh = deferred<Result<Identity>>()
    gateway.respond('getIdentity', () => staleRefresh.promise)
    const refresh = store.dispatch(handleForbidden())
    expect(store.getState().identity.refreshing).toBe(true)
    const refreshSignal = gateway.calls.getIdentity[1]

    await store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    const afterSwitch = store.getState().identity
    staleRefresh.resolve(fail({ kind: 'network' }))
    await refresh

    expect(refreshSignal?.aborted).toBe(true)
    expect(store.getState().identity).toEqual(afterSwitch)
    expect(afterSwitch).toMatchObject({ refreshing: false, error: null })
    expect(afterSwitch.identity?.activeTenantId).toBe('tenant-b')
  })

  it('descarta também a recarga que terminaria com sucesso', async () => {
    const { store, gateway } = await activeIn()
    const staleRefresh = deferred<Result<Identity>>()
    gateway.respond('getIdentity', () => staleRefresh.promise)
    const refresh = store.dispatch(handleForbidden())

    await store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    const afterSwitch = store.getState().identity
    staleRefresh.resolve(ok(twoTenantIdentity('tenant-a')))
    await refresh

    expect(store.getState().identity).toEqual(afterSwitch)
  })

  it('sessionEnded durante a troca deixa o estado inicial', async () => {
    const { store } = await activeIn()
    store.dispatch(sessionEnded({ reason: 'logout' }))
    expect(store.getState().identity.tenantSwitch.status).toBe('idle')
  })
})

describe('loja única restante após recarga da identidade', () => {
  it('handleForbidden que invalida a loja ativa dispara a seleção automática uma vez', async () => {
    const { store, gateway } = await activeIn('tenant-b')
    // Vínculo com a loja ativa removido: resta só a "Loja Alfa"; a sessão aponta para Beta.
    gateway.respond('getIdentity', ok(buildIdentity({ activeTenantId: 'tenant-b' })))
    gateway.respond('selectTenant', (tenantId) => ok(buildIdentity({ activeTenantId: tenantId })))

    await store.dispatch(handleForbidden())

    expect(gateway.calls.selectTenant.map((call) => call.tenantId)).toEqual(['tenant-a'])
    expect(store.getState().identity.identity?.activeTenantId).toBe('tenant-a')
    expect(store.getState().identity.autoSelectAttempted).toBe(true)

    await store.dispatch(handleForbidden())
    expect(gateway.calls.selectTenant).toHaveLength(1)
  })

  it('handleForbidden que mantém a loja ativa válida não seleciona nada', async () => {
    const { store, gateway } = await activeIn('tenant-a')
    gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))

    await store.dispatch(handleForbidden())

    expect(gateway.calls.selectTenant).toHaveLength(0)
  })
})
