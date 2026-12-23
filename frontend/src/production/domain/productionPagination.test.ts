import { describe, expect, it } from 'vitest'
import { ORDERS_PAGE_SIZE, RECORDS_PAGE_SIZE } from './productionPagination'

describe('paginação', () => {
  it('tamanhos de página do contrato', () => {
    expect(ORDERS_PAGE_SIZE).toBe(25)
    expect(RECORDS_PAGE_SIZE).toBe(50)
  })
})
