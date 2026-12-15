import { createSlice } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'
import { selectTenant } from '../application/thunks'
import { twoTenantIdentity } from '../application/testing/fakeIdentityGateway'
import { sessionEnded, tenantContextReset } from './events'
import { identitySlice } from './identitySlice'
import {
  selectIsSwitchingTenant,
  selectTenantContextVersion,
  selectTenantSwitchError,
} from './selectors'
import { sessionSlice } from './sessionSlice'
import type { IdentityState } from './types'

const reduce = identitySlice.reducer
const active: IdentityState = {
  ...identitySlice.getInitialState(),
  status: 'ready',
  identity: twoTenantIdentity('tenant-a'),
}
const root = (identity: IdentityState) => ({ session: sessionSlice.getInitialState(), identity })

describe('identity: transições de troca', () => {
  const arg = { tenantId: 'tenant-b' }

  it('idle → switching → idle', () => {
    const switching = reduce(active, selectTenant.pending('r', arg))
    expect(switching.tenantSwitch).toEqual({
      status: 'switching',
      targetTenantId: 'tenant-b',
      error: null,
    })
    const done = reduce(switching, selectTenant.fulfilled(twoTenantIdentity('tenant-b'), 'r', arg))
    expect(done.tenantSwitch.status).toBe('idle')
  })

  it('switching → failed; nova tentativa limpa o erro', () => {
    const failed = reduce(
      reduce(active, selectTenant.pending('r', arg)),
      selectTenant.rejected(null, 'r', arg, { kind: 'network' }, { discarded: false }),
    )
    expect(failed.tenantSwitch).toEqual({
      status: 'failed',
      targetTenantId: 'tenant-b',
      error: { kind: 'network' },
    })
    expect(reduce(failed, selectTenant.pending('r2', arg)).tenantSwitch.error).toBeNull()
  })

  it('ignora o resultado descartado', () => {
    const switching = reduce(active, selectTenant.pending('r', arg))
    const discarded = reduce(
      switching,
      selectTenant.rejected(null, 'r', arg, { kind: 'unexpected' }, { discarded: true }),
    )
    expect(discarded).toEqual(switching)
  })
})

describe('selectors de troca', () => {
  it('selectIsSwitchingTenant, selectTenantSwitchError e selectTenantContextVersion', () => {
    const arg = { tenantId: 'tenant-b' }
    const switching = reduce(active, selectTenant.pending('r', arg))
    expect(selectIsSwitchingTenant(root(switching))).toBe(true)
    expect(selectIsSwitchingTenant(root(active))).toBe(false)

    const failed = reduce(
      switching,
      selectTenant.rejected(null, 'r', arg, { kind: 'forbidden' }, { discarded: false }),
    )
    expect(selectTenantSwitchError(root(failed))).toEqual({ kind: 'forbidden' })

    const reset = reduce(active, tenantContextReset({ reason: 'switch' }))
    expect(selectTenantContextVersion(root(reset))).toBe(1)
  })
})

describe('obrigação dos slices com dados por loja', () => {
  // Exemplo do padrão que catálogo, preço e estoque devem seguir.
  const productsSlice = createSlice({
    name: 'exampleProducts',
    initialState: { items: [] as string[] },
    reducers: {
      received: (state, action: { payload: string[] }) => {
        state.items = action.payload
      },
    },
    extraReducers: (builder) => {
      builder
        .addCase(tenantContextReset, () => productsSlice.getInitialState())
        .addCase(sessionEnded, () => productsSlice.getInitialState())
    },
  })
  const loaded = productsSlice.reducer(undefined, productsSlice.actions.received(['camiseta']))

  it('volta ao inicial em tenantContextReset', () => {
    expect(productsSlice.reducer(loaded, tenantContextReset({ reason: 'switch' }))).toEqual({
      items: [],
    })
  })

  it('volta ao inicial em sessionEnded', () => {
    expect(productsSlice.reducer(loaded, sessionEnded({ reason: 'logout' }))).toEqual({
      items: [],
    })
  })
})
