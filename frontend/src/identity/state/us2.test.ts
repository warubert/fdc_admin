import { describe, expect, it } from 'vitest'
import { logout } from '../application/thunks'
import { sessionEnded } from './events'
import { identitySlice } from './identitySlice'
import { selectEndReason } from './selectors'
import { sessionSlice } from './sessionSlice'

const reduce = sessionSlice.reducer
const authenticated = {
  ...sessionSlice.getInitialState(),
  status: 'authenticated' as const,
  expiresAt: 123,
}

describe('session: encerramento', () => {
  it('logout.pending → ending', () => {
    expect(reduce(authenticated, logout.pending('r', undefined)).status).toBe('ending')
  })

  it.each(['logout', 'logout_unconfirmed', 'expired', 'revoked'] as const)(
    'sessionEnded(%s) → anonymous com o motivo',
    (reason) => {
      const ending = reduce(authenticated, logout.pending('r', undefined))
      expect(reduce(ending, sessionEnded({ reason }))).toEqual({
        ...sessionSlice.getInitialState(),
        endReason: reason,
        restore: 'done',
      })
      expect(reduce(authenticated, sessionEnded({ reason })).status).toBe('anonymous')
    },
  )

  it('selectEndReason', () => {
    const session = reduce(authenticated, sessionEnded({ reason: 'expired' }))
    expect(selectEndReason({ session, identity: identitySlice.getInitialState() })).toBe('expired')
  })
})
