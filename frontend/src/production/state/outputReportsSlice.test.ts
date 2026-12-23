import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { reportQueryKey } from '../../shared/domain/reportPagination'
import { loadOutputReport } from '../application/outputReportThunks'
import { initialOutputReportsState, outputReportsSlice } from './outputReportsSlice'

const reducer = outputReportsSlice.reducer
const QUERY = { from: '2026-12-01', to: '2026-12-31', variantId: null, page: 1 }
const page = { items: [], limit: 50, offset: 0, total: 0 }
const pending = reducer(initialOutputReportsState, loadOutputReport.pending('r1', QUERY))

describe('slice outputReports', () => {
  it('aplica só a resposta do requestId e da consulta atuais', () => {
    expect(reducer(pending, loadOutputReport.fulfilled(page, 'r1', QUERY)).output).toMatchObject({
      status: 'ready',
      queryKey: reportQueryKey(QUERY),
      value: page,
    })
    expect(reducer(pending, loadOutputReport.fulfilled(page, 'r0', QUERY)).output.value).toBe(
      undefined,
    )
    expect(
      reducer(pending, loadOutputReport.fulfilled(page, 'r1', { ...QUERY, page: 2 })).output.value,
    ).toBe(undefined)
  })

  it('guarda a falha', () => {
    const state = reducer(
      pending,
      loadOutputReport.rejected(null, 'r1', QUERY, { kind: 'network' }, { discarded: false }),
    )
    expect(state.output).toMatchObject({ status: 'failed', error: { kind: 'network' } })
  })

  it.each([
    ['troca de loja', tenantContextReset({ reason: 'switch' })],
    ['fim da sessão', sessionEnded({ reason: 'revoked' })],
  ])('é zerado na %s', (_, event) => {
    expect(reducer(pending, event)).toEqual(initialOutputReportsState)
  })
})
