import { describe, expect, it } from 'vitest'
import {
  EMPTY_FILTERS,
  hasFilters,
  orderListQueryString,
  ORDERS_PAGE_SIZE,
  parseOrderListParams,
  toOrderQuery,
  validateFilterDraft,
} from './orderFilters'

const CUSTOMER = '6f1c3f0e-6a0a-4a52-9d4a-0f3c3a1d2b10'
const parse = (query: string) => parseOrderListParams(new URLSearchParams(query))
const full = {
  status: 'confirmed',
  fulfillmentStatus: 'shipped',
  createdFrom: '2026-12-01',
  createdTo: '2026-12-29',
  number: 7,
  customerId: CUSTOMER,
} as const
const FULL_QUERY = `estado=confirmed&atendimento=shipped&de=2026-12-01&ate=2026-12-29&numero=7&cliente=${CUSTOMER}&pagina=3`

describe('filtros dos pedidos', () => {
  it('lê o endereço', () => {
    expect(parse('')).toEqual({ filters: EMPTY_FILTERS, page: 1, normalized: false })
    expect(parse(FULL_QUERY)).toEqual({ filters: full, page: 3, normalized: false })
  })

  it.each([
    'estado=paid',
    'atendimento=x',
    'de=2026-02-30',
    'ate=ontem',
    'numero=0',
    'numero=1.5',
    'cliente=maria@example.test',
    'pagina=0',
    'de=2026-12-10&ate=2026-12-01',
  ])('ignora o inválido e pede normalização: %s', (query) => {
    const parsed = parse(query)
    expect(parsed.normalized).toBe(true)
    expect(parsed.page).toBe(1)
    expect(parsed.filters.customerId).toBeNull()
  })

  it('escreve o endereço omitindo vazios e a página 1', () => {
    expect(orderListQueryString(EMPTY_FILTERS, 1)).toBe('')
    expect(orderListQueryString(full, 3)).toBe(FULL_QUERY)
    expect(orderListQueryString({ ...EMPTY_FILTERS, number: 2 }, 1)).toBe('numero=2')
  })

  it('valida o rascunho', () => {
    const draft = { createdFrom: '', createdTo: '', number: '' }
    expect(validateFilterDraft(draft)).toEqual({})
    expect(
      validateFilterDraft({ ...draft, createdFrom: '2026-12-10', createdTo: '2026-12-09' }),
    ).toEqual({ createdTo: 'before_from' })
    expect(validateFilterDraft({ ...draft, createdFrom: '2026-02-30', createdTo: 'x' })).toEqual({
      createdFrom: 'invalid_date',
      createdTo: 'invalid_date',
    })
    for (const number of ['0', '-1', '1.5', 'abc', '99999999999999999999']) {
      expect(validateFilterDraft({ ...draft, number })).toEqual({ number: 'invalid' })
    }
    expect(validateFilterDraft({ ...draft, number: ' 12 ' })).toEqual({})
  })

  it('monta a consulta da API', () => {
    expect(ORDERS_PAGE_SIZE).toBe(25)
    expect(toOrderQuery(EMPTY_FILTERS, 1)).toEqual({ limit: 25, offset: 0 })
    expect(toOrderQuery(full, 3)).toEqual({
      status: 'confirmed',
      fulfillment_status: 'shipped',
      created_from: '2026-12-01',
      created_to: '2026-12-29',
      number: 7,
      customer_id: CUSTOMER,
      limit: 25,
      offset: 50,
    })
  })

  it('sabe se há filtro', () => {
    expect(hasFilters(EMPTY_FILTERS)).toBe(false)
    expect(hasFilters({ ...EMPTY_FILTERS, customerId: CUSTOMER })).toBe(true)
  })
})
