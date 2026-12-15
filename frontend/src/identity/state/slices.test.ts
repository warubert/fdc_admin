import { describe, expect, it } from 'vitest'
import type { Identity } from '../domain/types'
import { loadIdentity } from '../application/thunks'
import { sessionEnded, sessionRenewed, tenantContextReset } from './events'
import { identitySlice } from './identitySlice'
import { sessionSlice } from './sessionSlice'

const identity: Identity = {
  user: { id: 'user-1', email: 'pessoa@example.test' },
  activeTenantId: 'tenant-a',
  memberships: [
    {
      tenantId: 'tenant-a',
      name: 'Loja Alfa',
      slug: 'loja-alfa',
      isOwner: true,
      role: 'owner',
      permissions: [],
    },
  ],
}

const reduceIdentity = identitySlice.reducer
const reduceSession = sessionSlice.reducer

const pending = loadIdentity.pending('req-1', undefined)
const fulfilled = loadIdentity.fulfilled(identity, 'req-1', undefined)
const rejected = loadIdentity.rejected(null, 'req-1', undefined, { kind: 'network' })

describe('estado inicial', () => {
  it('session começa anônima', () => {
    expect(sessionSlice.getInitialState()).toEqual({
      status: 'anonymous',
      expiresAt: null,
      endReason: null,
      loginError: null,
      rateLimitedUntil: null,
      restore: 'pending',
    })
  })

  it('identity começa vazia', () => {
    expect(identitySlice.getInitialState()).toEqual({
      status: 'idle',
      identity: null,
      error: null,
      tenantSwitch: { status: 'idle', targetTenantId: null, error: null },
      autoSelectAttempted: false,
      refreshing: false,
      tenantContextVersion: 0,
    })
  })
})

describe('eventos', () => {
  it('sessionEnded volta os dois slices ao inicial e incrementa a versão', () => {
    const loaded = reduceIdentity(reduceIdentity(undefined, pending), fulfilled)
    const ended = reduceIdentity(
      { ...loaded, tenantContextVersion: 3 },
      sessionEnded({ reason: 'expired' }),
    )
    expect(ended).toEqual({ ...identitySlice.getInitialState(), tenantContextVersion: 4 })

    const session = reduceSession(
      { ...sessionSlice.getInitialState(), status: 'authenticated', expiresAt: 123 },
      sessionEnded({ reason: 'expired' }),
    )
    expect(session).toEqual({
      ...sessionSlice.getInitialState(),
      endReason: 'expired',
      restore: 'done',
    })
  })

  it('tenantContextReset incrementa a versão', () => {
    const state = reduceIdentity(undefined, tenantContextReset({ reason: 'switch' }))
    expect(state.tenantContextVersion).toBe(1)
  })
})

describe('loadIdentity na primeira carga', () => {
  it('pending → loading', () => {
    expect(reduceIdentity(undefined, pending)).toMatchObject({ status: 'loading', error: null })
  })

  it('fulfilled → ready com a identidade', () => {
    expect(reduceIdentity(reduceIdentity(undefined, pending), fulfilled)).toMatchObject({
      status: 'ready',
      identity,
      error: null,
      refreshing: false,
    })
  })

  it('rejected → failed com o erro', () => {
    expect(reduceIdentity(reduceIdentity(undefined, pending), rejected)).toMatchObject({
      status: 'failed',
      identity: null,
      error: { kind: 'network' },
    })
  })
})

describe('loadIdentity como recarga', () => {
  const loaded = reduceIdentity(reduceIdentity(undefined, pending), fulfilled)

  it('pending marca refreshing sem mudar status', () => {
    expect(reduceIdentity(loaded, pending)).toMatchObject({ status: 'ready', refreshing: true })
  })

  it('fulfilled substitui a identidade e encerra a recarga', () => {
    const updated = { ...identity, activeTenantId: null }
    const state = reduceIdentity(
      reduceIdentity(loaded, pending),
      loadIdentity.fulfilled(updated, 'req-2', undefined),
    )
    expect(state).toMatchObject({ status: 'ready', refreshing: false, identity: updated })
  })

  it('rejected mantém a identidade anterior e o status', () => {
    const state = reduceIdentity(reduceIdentity(loaded, pending), rejected)
    expect(state).toMatchObject({
      status: 'ready',
      refreshing: false,
      identity,
      error: { kind: 'network' },
    })
  })
})

describe('sessionRenewed', () => {
  it('atualiza somente a expiração de uma sessão autenticada', () => {
    const authenticated = {
      ...sessionSlice.getInitialState(),
      status: 'authenticated' as const,
      expiresAt: 100,
      restore: 'done' as const,
    }
    expect(reduceSession(authenticated, sessionRenewed({ expiresAt: 200 }))).toEqual({
      ...authenticated,
      expiresAt: 200,
    })
  })

  it('é ignorado sem sessão autenticada', () => {
    const anonymous = sessionSlice.getInitialState()
    expect(reduceSession(anonymous, sessionRenewed({ expiresAt: 200 }))).toEqual(anonymous)
  })
})
