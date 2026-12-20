import { combineSlices, configureStore } from '@reduxjs/toolkit'
import { describe, expect, it, vi } from 'vitest'
import {
  createFakeIdentityGateway,
  deferred,
  ok,
  twoTenantIdentity,
} from '../../identity/application/testing/fakeIdentityGateway'
import { createCredentialStore, createRequestScope } from '../../identity/application/credentials'
import { login, selectTenant } from '../../identity/application/thunks'
import { identitySlice } from '../../identity/state/identitySlice'
import { sessionSlice } from '../../identity/state/sessionSlice'
import type { CatalogErrorKind } from '../domain/category'
import { createCatalogThunk, catalogThunkCreator, DISCARDED, settle } from './catalogThunk'

/** Erro de outro domínio: `kind` do catálogo e um campo a mais (research R2). */
interface RefinedError {
  kind: CatalogErrorKind
  reason?: 'duplicate_code'
}

type RefinedResult<T> = { ok: true; value: T } | { ok: false; error: RefinedError }

interface RefinedDeps {
  run: () => Promise<RefinedResult<number>>
}

const createRefinedThunk = catalogThunkCreator<RefinedDeps, RefinedError>()

const refined = createRefinedThunk<number, void>('test/refined', async (_, tools) => {
  const { extra, rejectWithValue, fulfillWithValue } = tools
  const outcome = await settle(tools, () => extra.run())
  if (outcome.discarded) return rejectWithValue({ kind: 'unexpected' }, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return fulfillWithValue(outcome.result.value)
})

async function setup(run: RefinedDeps['run']) {
  const gateway = createFakeIdentityGateway({
    getIdentity: ok(twoTenantIdentity('tenant-a')),
  })
  gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
  const extra = {
    gateway,
    credentials: createCredentialStore(),
    requestScope: createRequestScope(),
    clock: { now: () => 0 },
    run,
  }
  const store = configureStore({
    reducer: combineSlices(sessionSlice, identitySlice),
    middleware: (getDefault) => getDefault({ thunk: { extraArgument: extra } }),
  })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
  await vi.waitFor(() => expect(store.getState().identity.status).toBe('ready'))
  return { store, gateway }
}

describe('catalogThunkCreator com tipo de erro próprio', () => {
  it('devolve o valor em caso de sucesso', async () => {
    const { store } = await setup(async () => ({ ok: true, value: 7 }))
    const result = await store.dispatch(refined())
    expect(result.payload).toBe(7)
  })

  it('propaga o campo extra do erro e marca como não descartado', async () => {
    const { store } = await setup(async () => ({
      ok: false,
      error: { kind: 'conflict', reason: 'duplicate_code' },
    }))
    const result = await store.dispatch(refined())
    expect(result.payload).toEqual({ kind: 'conflict', reason: 'duplicate_code' })
    expect(result.meta).toMatchObject({ discarded: false })
  })

  it('em 403 recarrega a identidade antes de rejeitar', async () => {
    const { store, gateway } = await setup(async () => ({
      ok: false,
      error: { kind: 'forbidden' },
    }))
    const before = gateway.calls.getIdentity.length
    const result = await store.dispatch(refined())
    expect(result.payload).toEqual({ kind: 'forbidden' })
    expect(gateway.calls.getIdentity.length).toBe(before + 1)
  })

  it('descarta o resultado quando a loja muda durante a chamada', async () => {
    const pending = deferred<RefinedResult<number>>()
    const { store } = await setup(() => pending.promise)
    const running = store.dispatch(refined())
    await store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve({ ok: true, value: 1 })
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})

describe('uso atual do catálogo', () => {
  it('mantém o criador padrão e o valor de descarte', () => {
    expect(typeof createCatalogThunk).toBe('function')
    expect(DISCARDED).toEqual({ kind: 'unexpected' })
  })
})
