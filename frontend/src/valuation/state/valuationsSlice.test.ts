import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { initialValuationsState, valuationsSlice, type ValuationsState } from './valuationsSlice'

const reducer = valuationsSlice.reducer

describe('slice de valorização', () => {
  it('estado inicial vazio', () => {
    expect(initialValuationsState).toEqual({
      items: {},
      entries: {},
      tenant: { status: 'idle' },
      itemList: { status: 'idle' },
    })
    expect(reducer(undefined, { type: 'qualquer' })).toEqual(initialValuationsState)
  })

  const dirty: ValuationsState = {
    items: {
      'material:m1': {
        status: 'ready',
        value: {
          itemKind: 'material',
          itemId: 'm1',
          variant: null,
          material: { name: 'Tecido', baseUnit: 'm' },
          quantity: '1',
          unit: 'm',
          hasCost: false,
          stockValue: null,
          averageUnitCost: null,
        },
      },
    },
    entries: { 'material:m1': { status: 'loading', requestId: 'r1' } },
    tenant: { status: 'failed', error: { kind: 'network' } },
    itemList: { status: 'loading', requestId: 'r2' },
  }

  it.each([
    ['troca de loja', tenantContextReset({ reason: 'switch' })],
    ['fim da sessão', sessionEnded({ reason: 'logout' })],
  ])('%s volta ao estado inicial', (_, action) => {
    expect(reducer(dirty, action)).toEqual(initialValuationsState)
  })
})
