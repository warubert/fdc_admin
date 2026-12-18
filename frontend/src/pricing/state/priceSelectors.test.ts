import { describe, expect, it } from 'vitest'
import { selectPriceEntries, selectPriceEntry } from './priceSelectors'
import type { PricesState } from './pricesSlice'

const prices: PricesState = {
  entries: { v1: { status: 'priced', amount: '10', requestId: 'r1' } },
}

describe('selectPriceEntry', () => {
  it('devolve a entrada da variante', () => {
    expect(selectPriceEntry({ prices }, 'v1')).toEqual(prices.entries.v1)
  })

  it('devolve undefined para variante ainda não pedida', () => {
    expect(selectPriceEntry({ prices }, 'v2')).toBeUndefined()
  })
})

describe('selectPriceEntries', () => {
  it('devolve o mapa de entradas', () => {
    expect(selectPriceEntries({ prices })).toBe(prices.entries)
  })
})
