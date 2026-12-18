import { describe, expect, it } from 'vitest'
import { variant } from '../application/testing/fakeVariantGateway'
import { selectOptionNameSuggestions, selectVariantPage } from './variantSelectors'
import { initialVariantsState, type VariantsState } from './variantsSlice'

const state = (variants: Partial<VariantsState> = {}) => ({
  variants: { ...initialVariantsState, ...variants },
})

describe('selectVariantPage', () => {
  it('expõe o estado das variantes', () => {
    const current = state({ status: 'ready' })
    expect(selectVariantPage(current)).toBe(current.variants)
  })
})

describe('selectOptionNameSuggestions', () => {
  it('nomes distintos das variantes carregadas, memoizados', () => {
    const current = state({
      items: [
        variant({ options: [{ name: 'Tamanho', value: 'M' }] }),
        variant({ options: [{ name: 'cor', value: 'Azul' }] }),
      ],
    })
    const first = selectOptionNameSuggestions(current)
    expect(first).toEqual(['cor', 'Tamanho'])
    expect(selectOptionNameSuggestions({ ...current })).toBe(first)
  })
})
