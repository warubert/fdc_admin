import { describe, expect, it } from 'vitest'
import {
  incompleteVariantCost,
  noSpecificationVariantCost,
  variantCost,
} from '../application/testing/costingFixtures'
import { fixAvailability } from './fixAvailability'

describe('fixAvailability', () => {
  it('estimativa completa de variante ativa: ok', () => {
    expect(fixAvailability(variantCost())).toBe('ok')
  })
  it('incompleta, sem ficha e arquivada', () => {
    expect(fixAvailability(incompleteVariantCost())).toBe('incomplete')
    expect(fixAvailability(noSpecificationVariantCost())).toBe('no_specification')
    expect(fixAvailability(variantCost({ variantStatus: 'archived' }))).toBe('archived')
  })
  it('arquivada tem prioridade sobre os demais motivos', () => {
    expect(fixAvailability(incompleteVariantCost({ variantStatus: 'archived' }))).toBe('archived')
  })
})
