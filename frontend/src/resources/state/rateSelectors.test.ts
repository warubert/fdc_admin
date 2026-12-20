import { describe, expect, it } from 'vitest'
import { loadEffectiveRate, loadRateHistory } from '../application/rateThunks'
import { laborRate, TODAY, WORK_CENTER_ID } from '../application/testing/fakeResourceGateways'
import { setupResourcesStore } from '../application/testing/resourcesStore'
import type { LaborRate, RateOwner } from '../domain/rate'
import {
  selectEffectiveRate,
  selectMinimumStart,
  selectRateHistory,
  selectRateOwner,
  selectRatePage,
  selectRateRows,
} from './rateSelectors'

const owner: RateOwner = { kind: 'work_center', id: WORK_CENTER_ID }

const manyRates = (count: number): LaborRate[] =>
  Array.from({ length: count }, (_, index) =>
    laborRate({
      id: `r-${String(index + 1).padStart(3, '0')}`,
      effectiveFrom: new Date(Date.UTC(2020, 0, 1 + index)).toISOString().slice(0, 10),
    }),
  )

async function withHistory(rates: LaborRate[]) {
  const { store } = await setupResourcesStore()
  const arg = owner
  store.dispatch(loadRateHistory.pending('h1', arg))
  store.dispatch(loadRateHistory.fulfilled({ rates, truncated: rates.length > 900 }, 'h1', arg))
  return store.getState()
}

describe('seletores de taxas', () => {
  it('estado inicial: sem dono, vazio e sem taxa vigente', async () => {
    const { store } = await setupResourcesStore()
    const state = store.getState()
    expect(selectRateOwner(state)).toBeNull()
    expect(selectRateHistory(state).load).toBe('idle')
    expect(selectRateRows(state, TODAY)).toEqual([])
    expect(selectEffectiveRate(state).value).toBeNull()
    expect(selectMinimumStart(state, TODAY)).toBe('2000-01-01')
  })

  it('selectRateRows deriva fim e situação e é memoizado', async () => {
    const state = await withHistory([
      laborRate({ id: 'a', effectiveFrom: '2026-01-01' }),
      laborRate({ id: 'b', effectiveFrom: '2026-12-01' }),
      laborRate({ id: 'c', effectiveFrom: '2027-01-01' }),
    ])
    const rows = selectRateRows(state, TODAY)
    expect(rows.map((row) => [row.rate.id, row.endsOn, row.situation])).toEqual([
      ['a', '2026-11-30', 'ended'],
      ['b', '2026-12-31', 'current'],
      ['c', null, 'future'],
    ])
    expect(selectRateRows(state, TODAY)).toBe(rows)
  })

  it('selectMinimumStart usa o histórico carregado', async () => {
    const state = await withHistory([laborRate({ effectiveFrom: '2027-01-01' })])
    expect(selectMinimumStart(state, TODAY)).toBe('2027-01-02')
  })

  it('selectRatePage pagina localmente de 25 em 25 e limita a página', async () => {
    const state = await withHistory(manyRates(60))
    const first = selectRatePage(state, 1, TODAY)
    expect(first).toMatchObject({ page: 1, pageCount: 3, total: 60 })
    expect(first.rows).toHaveLength(25)
    const last = selectRatePage(state, 3, TODAY)
    expect(last.rows).toHaveLength(10)
    expect(selectRatePage(state, 99, TODAY).page).toBe(3)
    expect(selectRatePage(state, 0, TODAY).page).toBe(1)
  })

  it('selectRatePage com histórico vazio tem uma página sem linhas', async () => {
    const { store } = await setupResourcesStore()
    expect(selectRatePage(store.getState(), 1, TODAY)).toEqual({
      rows: [],
      page: 1,
      pageCount: 1,
      total: 0,
    })
  })

  it('selectEffectiveRate devolve a resposta do servidor', async () => {
    const { store } = await setupResourcesStore()
    const arg = { owner, date: TODAY }
    store.dispatch(loadEffectiveRate.pending('e1', arg))
    store.dispatch(loadEffectiveRate.fulfilled({ date: TODAY, rate: laborRate() }, 'e1', arg))
    expect(selectEffectiveRate(store.getState())).toMatchObject({
      load: 'ready',
      value: { date: TODAY, rate: laborRate() },
    })
  })
})
