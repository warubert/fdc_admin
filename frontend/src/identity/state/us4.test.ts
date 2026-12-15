import { describe, expect, it } from 'vitest'
import { hideCredentials, login } from '../application/thunks'
import { createFakeIdentityGateway, fail } from '../application/testing/fakeIdentityGateway'
import { createRecordingStore, NOW } from '../application/testing/recordingStore'
import { identitySlice } from './identitySlice'
import { selectRateLimitedUntil } from './selectors'
import { sessionSlice } from './sessionSlice'

const arg = hideCredentials({ email: 'a@b.c', password: 'x' })

describe('session: limite de tentativas', () => {
  it('login.rejected com rate_limited define rateLimitedUntil a partir do relógio', async () => {
    const gateway = createFakeIdentityGateway({
      login: fail({ kind: 'rate_limited', retryAfterSeconds: 17 }),
    })
    const { store } = createRecordingStore({ gateway })

    await store.dispatch(login({ email: 'a@b.c', password: 'x' }))

    expect(store.getState().session.rateLimitedUntil).toBe(NOW + 17_000)
    expect(selectRateLimitedUntil(store.getState())).toBe(NOW + 17_000)
  })

  it('outras falhas não definem bloqueio', () => {
    const state = sessionSlice.reducer(
      undefined,
      login.rejected(null, 'r', arg, { kind: 'network' }, { rejectedAt: 1000 }),
    )
    expect(state.rateLimitedUntil).toBeNull()
  })

  it('login bem-sucedido limpa o bloqueio', () => {
    const limited = sessionSlice.reducer(
      undefined,
      login.rejected(
        null,
        'r',
        arg,
        { kind: 'rate_limited', retryAfterSeconds: 5 },
        { rejectedAt: 1000 },
      ),
    )
    expect(limited.rateLimitedUntil).toBe(6000)
    const state = sessionSlice.reducer(limited, login.fulfilled({ expiresAt: 1 }, 'r', arg))
    expect(state.rateLimitedUntil).toBeNull()
    expect(
      selectRateLimitedUntil({ session: state, identity: identitySlice.getInitialState() }),
    ).toBeNull()
  })
})
