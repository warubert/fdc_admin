import { describe, expect, it } from 'vitest'
import {
  hasNextReportPage,
  lastReportPage,
  REPORT_PAGE_SIZE,
  reportOffset,
  reportQueryKey,
} from './reportPagination'

describe('paginação de relatório', () => {
  it('usa 50 linhas por página e deslocamento', () => {
    expect(REPORT_PAGE_SIZE).toBe(50)
    expect(reportOffset(1)).toBe(0)
    expect(reportOffset(3)).toBe(100)
  })

  it.each([
    [0, 1],
    [1, 1],
    [50, 1],
    [51, 2],
    [120, 3],
  ])('total %i tem última página %i', (total, page) => {
    expect(lastReportPage(total)).toBe(page)
  })

  it('nunca passa do deslocamento 10.000', () => {
    expect(lastReportPage(1_000_000)).toBe(201)
    expect(reportOffset(lastReportPage(1_000_000))).toBe(10_000)
    expect(hasNextReportPage(201, 50, 1_000_000)).toBe(false)
    expect(hasNextReportPage(200, 50, 1_000_000)).toBe(true)
  })

  it('há próxima só enquanto restam linhas', () => {
    expect(hasNextReportPage(1, 50, 120)).toBe(true)
    expect(hasNextReportPage(3, 20, 120)).toBe(false)
    expect(hasNextReportPage(1, 50, 50)).toBe(false)
    expect(hasNextReportPage(1, 0, 0)).toBe(false)
    expect(hasNextReportPage(9, 0, 120)).toBe(false)
  })

  it('a chave da consulta é estável com e sem variante', () => {
    const query = { from: '2026-01-01', to: '2026-01-31', variantId: null, page: 1 }
    expect(reportQueryKey(query)).toBe(reportQueryKey({ ...query }))
    expect(reportQueryKey(query)).not.toBe(reportQueryKey({ ...query, variantId: 'v1' }))
    expect(reportQueryKey(query)).not.toBe(reportQueryKey({ ...query, page: 2 }))
    expect(reportQueryKey(query)).not.toBe(reportQueryKey({ ...query, to: '2026-02-01' }))
  })
})
