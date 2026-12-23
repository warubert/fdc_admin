import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  initialOverheadRatesState,
  overheadRatesSlice,
  type OverheadRatesState,
} from './overheadRatesSlice'

const reducer = overheadRatesSlice.reducer

const populated: OverheadRatesState = {
  effective: { status: 'loading', requestId: 'r1' },
  history: { status: 'failed', error: { kind: 'forbidden' } },
}

describe('overheadRatesSlice', () => {
  it('estado inicial ocioso', () => {
    const state = reducer(undefined, { type: '@@init' })
    expect(state).toEqual(initialOverheadRatesState)
    expect(state).toEqual({ effective: { status: 'idle' }, history: { status: 'idle' } })
  })

  it('volta ao inicial na troca de loja', () => {
    expect(reducer(populated, tenantContextReset({ reason: 'switch' }))).toEqual(
      initialOverheadRatesState,
    )
  })

  it('volta ao inicial no fim da sessão', () => {
    expect(reducer(populated, sessionEnded({ reason: 'revoked' }))).toEqual(
      initialOverheadRatesState,
    )
  })
})
