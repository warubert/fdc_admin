import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { reportQueryKey } from '../../shared/domain/reportPagination'
import { loadOrderCostReport, loadVariantCostReport } from '../application/costReportThunks'
import {
  orderReportRow,
  reportPage,
  variantReportRow,
} from '../application/testing/actualCostFixtures'
import { costReportsSlice, initialCostReportsState } from './costReportsSlice'

const reducer = costReportsSlice.reducer
const QUERY = { from: '2026-12-01', to: '2026-12-31', variantId: null, page: 1 }
const NEXT = { ...QUERY, page: 2 }
const page = reportPage([orderReportRow()])
const pending = reducer(initialCostReportsState, loadOrderCostReport.pending('r1', QUERY))

describe('slice costReports', () => {
  it('guarda a página com a chave da consulta, um relatório por entrada', () => {
    let state = reducer(pending, loadOrderCostReport.fulfilled(page, 'r1', QUERY))
    expect(state.orders).toMatchObject({
      status: 'ready',
      queryKey: reportQueryKey(QUERY),
      value: page,
    })
    expect(state.variants.status).toBe('idle')
    const variants = reportPage([variantReportRow()])
    state = reducer(state, loadVariantCostReport.pending('v1', QUERY))
    state = reducer(state, loadVariantCostReport.fulfilled(variants, 'v1', QUERY))
    expect(state.variants.value).toEqual(variants)
    expect(state.orders.value).toEqual(page)
  })

  it('ignora requestId obsoleto e consulta diferente da atual', () => {
    const state = reducer(pending, loadOrderCostReport.pending('r2', NEXT))
    const late = reducer(state, loadOrderCostReport.fulfilled(page, 'r1', QUERY))
    expect(late.orders.status).toBe('loading')
    expect(late.orders.value).toBeUndefined()
    const wrongKey = reducer(state, loadOrderCostReport.fulfilled(page, 'r2', QUERY))
    expect(wrongKey.orders.value).toBeUndefined()
  })

  it('guarda a falha e ignora a descartada', () => {
    const rejected = (discarded: boolean) =>
      reducer(
        pending,
        loadOrderCostReport.rejected(null, 'r1', QUERY, { kind: 'validation' }, { discarded }),
      )
    expect(rejected(false).orders).toMatchObject({
      status: 'failed',
      error: { kind: 'validation' },
    })
    expect(rejected(true).orders.status).toBe('loading')
  })

  it.each([
    ['troca de loja', tenantContextReset({ reason: 'switch' })],
    ['fim da sessão', sessionEnded({ reason: 'revoked' })],
  ])('é zerado na %s', (_, event) => {
    expect(reducer(pending, event)).toEqual(initialCostReportsState)
  })
})
