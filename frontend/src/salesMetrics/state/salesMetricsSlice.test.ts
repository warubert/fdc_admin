import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { salesMetrics } from '../application/testing/fakeSalesMetricsGateway'
import { loadSalesMetrics } from '../application/salesMetricsThunks'
import { selectSalesMetrics, type SalesMetricsRootState } from './salesMetricsSelectors'
import { initialSalesMetricsState, salesMetricsSlice } from './salesMetricsSlice'

const reduce = salesMetricsSlice.reducer
const QUERY = { from: '2026-12-01', to: '2026-12-29', top: 10 }
const KEY = '2026-12-01|2026-12-29|10'
const pending = (requestId: string, query = QUERY) => loadSalesMetrics.pending(requestId, query)
const fulfilled = (requestId: string, query = QUERY, data = salesMetrics()) =>
  loadSalesMetrics.fulfilled(data, requestId, query)
const loaded = () => [pending('a'), fulfilled('a')].reduce(reduce, initialSalesMetricsState)
const root = (state: typeof initialSalesMetricsState) =>
  ({ salesMetrics: state }) as SalesMetricsRootState

describe('slice salesMetrics', () => {
  it('começa vazio', () => {
    expect(reduce(undefined, { type: 'x' })).toEqual({ key: null, data: null, requestId: null })
  })

  it('grava os dados com a chave da consulta', () => {
    expect(loaded()).toMatchObject({ key: KEY, data: salesMetrics() })
  })

  it('a recusa não altera os dados', () => {
    const state = loaded()
    const after = [
      pending('b'),
      loadSalesMetrics.rejected(null, 'b', QUERY, { kind: 'unavailable' }),
    ].reduce(reduce, state)
    expect(after).toMatchObject({ key: state.key, data: state.data })
  })

  it('a resposta atrasada de uma consulta anterior não substitui a atual', () => {
    const next = { ...QUERY, top: 5 }
    const current = salesMetrics({ orders: 9 })
    const state = [
      pending('a'),
      pending('b', next),
      fulfilled('b', next, current),
      fulfilled('a'),
    ].reduce(reduce, initialSalesMetricsState)
    expect(state).toMatchObject({ key: '2026-12-01|2026-12-29|5', data: current })
  })

  it.each([tenantContextReset({ reason: 'switch' }), sessionEnded({ reason: 'revoked' })])(
    'zera em $type',
    (action) => {
      expect(reduce(loaded(), action)).toEqual(initialSalesMetricsState)
    },
  )

  it('selectSalesMetrics só devolve os dados da própria chave', () => {
    const state = root(loaded())
    expect(selectSalesMetrics(state, KEY)).toEqual(salesMetrics())
    expect(selectSalesMetrics(state, '2026-12-01|2026-12-29|5')).toBeNull()
    expect(selectSalesMetrics(root(initialSalesMetricsState), KEY)).toBeNull()
  })
})
