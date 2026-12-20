import type { UnknownAction } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { addRate, cancelRate, loadEffectiveRate, loadRateHistory } from '../application/rateThunks'
import { laborRate, WORK_CENTER_ID } from '../application/testing/fakeResourceGateways'
import type { RateOwner } from '../domain/rate'
import { nextRateIntent } from '../domain/rateIntent'
import {
  initialResourceRatesState,
  resourceRatesSlice,
  type ResourceRatesState,
} from './resourceRatesSlice'

const reducer = resourceRatesSlice.reducer
const reduce = (actions: UnknownAction[], state: ResourceRatesState = initialResourceRatesState) =>
  actions.reduce(reducer, state)

const owner: RateOwner = { kind: 'work_center', id: WORK_CENTER_ID }
const other: RateOwner = { kind: 'work_center', id: '22222222-2222-4222-8222-222222222222' }
const history = { rates: [laborRate()], truncated: false }
const effective = { date: '2026-12-19', rate: laborRate() }

describe('histórico', () => {
  it('guarda o dono, as taxas e o aviso de truncado', () => {
    const state = reduce([
      loadRateHistory.pending('h1', owner),
      loadRateHistory.fulfilled({ rates: [laborRate()], truncated: true }, 'h1', owner),
    ])
    expect(state.owner).toEqual(owner)
    expect(state.history).toMatchObject({ load: 'ready', truncated: true, error: null })
    expect(state.history.rates).toEqual([laborRate()])
  })

  it('acumula as páginas já reunidas pelo thunk (várias taxas no mesmo resultado)', () => {
    const many = [laborRate({ id: 'a' }), laborRate({ id: 'b' }), laborRate({ id: 'c' })]
    const state = reduce([
      loadRateHistory.pending('h1', owner),
      loadRateHistory.fulfilled({ rates: many, truncated: false }, 'h1', owner),
    ])
    expect(state.history.rates.map((rate) => rate.id)).toEqual(['a', 'b', 'c'])
  })

  it('recarregar o mesmo dono mantém as taxas até a nova resposta', () => {
    const ready = reduce([
      loadRateHistory.pending('h1', owner),
      loadRateHistory.fulfilled(history, 'h1', owner),
    ])
    const loading = reduce([loadRateHistory.pending('h2', owner)], ready)
    expect(loading.history).toMatchObject({ load: 'loading', requestId: 'h2' })
    expect(loading.history.rates).toHaveLength(1)
  })

  it('trocar de dono limpa histórico e taxa vigente', () => {
    const ready = reduce([
      loadRateHistory.pending('h1', owner),
      loadRateHistory.fulfilled(history, 'h1', owner),
      loadEffectiveRate.pending('e1', { owner, date: '2026-12-19' }),
      loadEffectiveRate.fulfilled(effective, 'e1', { owner, date: '2026-12-19' }),
    ])
    const moved = reduce([loadRateHistory.pending('h2', other)], ready)
    expect(moved.owner).toEqual(other)
    expect(moved.history).toMatchObject({ rates: [], truncated: false, load: 'loading' })
    expect(moved.effective).toMatchObject({ value: null, load: 'idle' })
  })

  it('ignora resultado de pedido obsoleto', () => {
    const state = reduce([
      loadRateHistory.pending('h1', owner),
      loadRateHistory.pending('h2', owner),
      loadRateHistory.fulfilled(history, 'h1', owner),
    ])
    expect(state.history).toMatchObject({ load: 'loading', rates: [] })
  })

  it('falha guarda o erro; descartada ou obsoleta não altera', () => {
    const pending = reduce([loadRateHistory.pending('h1', owner)])
    const failed = reduce(
      [loadRateHistory.rejected(null, 'h1', owner, { kind: 'unavailable' }, { discarded: false })],
      pending,
    )
    expect(failed.history).toMatchObject({ load: 'failed', error: { kind: 'unavailable' } })
    const discarded = reduce(
      [loadRateHistory.rejected(null, 'h1', owner, { kind: 'unexpected' }, { discarded: true })],
      pending,
    )
    expect(discarded.history.load).toBe('loading')
    const stale = reduce(
      [loadRateHistory.rejected(null, 'h0', owner, { kind: 'network' }, { discarded: false })],
      pending,
    )
    expect(stale.history.load).toBe('loading')
  })
})

describe('taxa vigente', () => {
  it('guarda a resposta do servidor, inclusive "sem taxa"', () => {
    const state = reduce([
      loadEffectiveRate.pending('e1', { owner, date: '2026-12-19' }),
      loadEffectiveRate.fulfilled({ date: '2026-12-19', rate: null }, 'e1', {
        owner,
        date: '2026-12-19',
      }),
    ])
    expect(state.effective).toMatchObject({ load: 'ready', value: { rate: null } })
  })

  it('ignora resposta obsoleta e guarda falha', () => {
    const arg = { owner, date: '2026-12-19' }
    const state = reduce([
      loadEffectiveRate.pending('e1', arg),
      loadEffectiveRate.pending('e2', arg),
      loadEffectiveRate.fulfilled(effective, 'e1', arg),
    ])
    expect(state.effective).toMatchObject({ load: 'loading', value: null })
    const failed = reduce(
      [loadEffectiveRate.rejected(null, 'e2', arg, { kind: 'network' }, { discarded: false })],
      state,
    )
    expect(failed.effective).toMatchObject({ load: 'failed', error: { kind: 'network' } })
  })
})

describe('escritas', () => {
  it('incluir e cancelar não alteram o estado (a tela recarrega)', () => {
    const ready = reduce([
      loadRateHistory.pending('h1', owner),
      loadRateHistory.fulfilled(history, 'h1', owner),
    ])
    const intent = nextRateIntent(
      null,
      owner,
      { hourlyRate: '1', effectiveFrom: '2026-12-20' },
      () => 'k',
    )
    expect(reduce([addRate.fulfilled(laborRate(), 'a1', { owner, intent })], ready)).toEqual(ready)
    expect(
      reduce([cancelRate.fulfilled(laborRate(), 'c1', { owner, rateId: 'x' })], ready),
    ).toEqual(ready)
  })
})

describe('troca de loja e fim da sessão', () => {
  const ready = reduce([
    loadRateHistory.pending('h1', owner),
    loadRateHistory.fulfilled(history, 'h1', owner),
  ])

  it('voltam ao estado inicial', () => {
    expect(reduce([tenantContextReset({ reason: 'switch' })], ready)).toEqual(
      initialResourceRatesState,
    )
    expect(reduce([sessionEnded({ reason: 'logout' })], ready)).toEqual(initialResourceRatesState)
  })
})
