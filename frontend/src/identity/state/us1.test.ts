import { describe, expect, it } from 'vitest'
import { hideCredentials, login, selectTenant } from '../application/thunks'
import { twoTenantIdentity } from '../application/testing/fakeIdentityGateway'
import { identitySlice } from './identitySlice'
import {
  selectActiveMembership,
  selectIdentity,
  selectIsAuthenticated,
  selectIsRefreshingIdentity,
  selectLoginError,
  selectNavigationAreas,
  selectTenantEntry,
} from './selectors'
import { sessionSlice } from './sessionSlice'
import type { IdentityRootState, IdentityState } from './types'

const loginArg = hideCredentials({ email: 'a@b.c', password: 'x' })
const session = sessionSlice.reducer
const identityReducer = identitySlice.reducer

describe('session: login', () => {
  it('pending → authenticating e limpa o erro anterior', () => {
    const state = session(
      {
        ...sessionSlice.getInitialState(),
        loginError: { kind: 'network' },
        endReason: 'expired',
      },
      login.pending('r', loginArg),
    )
    expect(state).toMatchObject({ status: 'authenticating', loginError: null, endReason: null })
  })

  it('fulfilled → authenticated com expiresAt', () => {
    const state = session(
      session(undefined, login.pending('r', loginArg)),
      login.fulfilled({ expiresAt: 123 }, 'r', loginArg),
    )
    expect(state).toMatchObject({ status: 'authenticated', expiresAt: 123, loginError: null })
  })

  it('rejected → anonymous com o erro', () => {
    const state = session(
      session(undefined, login.pending('r', loginArg)),
      login.rejected(null, 'r', loginArg, { kind: 'invalid_credentials' }, { rejectedAt: 0 }),
    )
    expect(state).toMatchObject({
      status: 'anonymous',
      loginError: { kind: 'invalid_credentials' },
    })
  })
})

describe('identity: selectTenant', () => {
  const ready: IdentityState = {
    ...identitySlice.getInitialState(),
    status: 'ready',
    identity: twoTenantIdentity(),
  }

  it('pending marca a troca e, com auto, a tentativa automática', () => {
    const auto = identityReducer(
      ready,
      selectTenant.pending('r', { tenantId: 'tenant-a', auto: true }),
    )
    expect(auto.tenantSwitch).toEqual({
      status: 'switching',
      targetTenantId: 'tenant-a',
      error: null,
    })
    expect(auto.autoSelectAttempted).toBe(true)

    const manual = identityReducer(ready, selectTenant.pending('r', { tenantId: 'tenant-a' }))
    expect(manual.autoSelectAttempted).toBe(false)
  })

  it('fulfilled grava a identidade e encerra a troca', () => {
    const arg = { tenantId: 'tenant-b' }
    const state = identityReducer(
      identityReducer(ready, selectTenant.pending('r', arg)),
      selectTenant.fulfilled(twoTenantIdentity('tenant-b'), 'r', arg),
    )
    expect(state.identity?.activeTenantId).toBe('tenant-b')
    expect(state.tenantSwitch).toEqual({ status: 'idle', targetTenantId: null, error: null })
  })

  it('rejected marca a falha e não mantém loja ativa', () => {
    const arg = { tenantId: 'tenant-b' }
    const active = { ...ready, identity: twoTenantIdentity('tenant-a') }
    const state = identityReducer(
      identityReducer(active, selectTenant.pending('r', arg)),
      selectTenant.rejected(null, 'r', arg, { kind: 'unavailable' }, { discarded: false }),
    )
    expect(state.tenantSwitch).toEqual({
      status: 'failed',
      targetTenantId: 'tenant-b',
      error: { kind: 'unavailable' },
    })
    expect(state.identity?.activeTenantId).toBeNull()
  })
})

describe('selectors de US1', () => {
  const root = (identity: Partial<IdentityState>, status = 'authenticated' as const) =>
    ({
      session: { ...sessionSlice.getInitialState(), status },
      identity: { ...identitySlice.getInitialState(), ...identity },
    }) satisfies IdentityRootState

  it('selectIsAuthenticated e selectLoginError', () => {
    expect(selectIsAuthenticated(root({}))).toBe(true)
    const anonymous = {
      ...root({}),
      session: { ...sessionSlice.getInitialState(), loginError: { kind: 'network' as const } },
    }
    expect(selectIsAuthenticated(anonymous)).toBe(false)
    expect(selectLoginError(anonymous)).toEqual({ kind: 'network' })
  })

  it('selectIdentity, selectActiveMembership e selectTenantEntry', () => {
    const state = root({ status: 'ready', identity: twoTenantIdentity('tenant-b') })
    expect(selectIdentity(state)?.user.email).toBe('pessoa@example.test')
    expect(selectActiveMembership(state)?.name).toBe('Loja Beta')
    expect(selectTenantEntry(state)).toEqual({ kind: 'active', tenantId: 'tenant-b' })
    expect(selectTenantEntry(state)).toBe(selectTenantEntry(state))
    expect(selectTenantEntry(root({}))).toBeNull()
    expect(selectActiveMembership(root({}))).toBeNull()
  })

  it('selectNavigationAreas usa a membership ativa', () => {
    const state = root({ status: 'ready', identity: twoTenantIdentity('tenant-a') })
    expect(selectNavigationAreas(state).map((area) => area.label)).toEqual(['Visão geral'])
    expect(selectNavigationAreas(state)).toBe(selectNavigationAreas(state))
    expect(selectNavigationAreas(root({}))).toEqual([])
  })

  it('selectIsRefreshingIdentity', () => {
    expect(selectIsRefreshingIdentity(root({ refreshing: true }))).toBe(true)
    expect(selectIsRefreshingIdentity(root({}))).toBe(false)
  })
})
