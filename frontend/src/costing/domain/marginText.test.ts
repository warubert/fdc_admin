import { describe, expect, it } from 'vitest'
import {
  completeEstimate,
  incompleteEstimate,
  noSpecificationEstimate,
  variantCost,
} from '../application/testing/costingFixtures'
import { marginUnavailableReason } from './marginText'
import type { VariantCost } from './variantCost'

const none = { amount: null, percent: null }

describe('marginUnavailableReason', () => {
  it('margem disponível não tem motivo', () => {
    expect(marginUnavailableReason('estimated', variantCost(), 'amount')).toBeNull()
    expect(marginUnavailableReason('standard', variantCost(), 'percent')).toBeNull()
  })

  it('sem preço, o motivo é "no_price" nas duas margens e nos dois campos', () => {
    const cost: VariantCost = variantCost({
      price: null,
      estimatedMargin: none,
      standardMargin: none,
    })
    expect(marginUnavailableReason('estimated', cost, 'amount')).toBe('no_price')
    expect(marginUnavailableReason('standard', cost, 'percent')).toBe('no_price')
  })

  it('estimativa incompleta explica a margem estimada', () => {
    const cost = variantCost({ estimate: incompleteEstimate(), estimatedMargin: none })
    expect(marginUnavailableReason('estimated', cost, 'amount')).toBe('incomplete')
  })

  it('sem ficha vigente explica a margem estimada', () => {
    const cost = variantCost({ estimate: noSpecificationEstimate(), estimatedMargin: none })
    expect(marginUnavailableReason('estimated', cost, 'percent')).toBe('no_specification')
  })

  it('sem padrão vigente explica a margem padrão', () => {
    const cost = variantCost({ currentStandardCost: null, standardMargin: none })
    expect(marginUnavailableReason('standard', cost, 'amount')).toBe('no_standard')
  })

  it('preço zero explica só o percentual', () => {
    const cost = variantCost({
      estimate: completeEstimate(),
      price: { amount: '0.00', currency: 'BRL' },
      estimatedMargin: { amount: '-19.10', percent: null },
    })
    expect(marginUnavailableReason('estimated', cost, 'percent')).toBe('zero_price')
    expect(marginUnavailableReason('estimated', cost, 'amount')).toBeNull()
  })

  it('o custo ausente tem prioridade sobre o preço zero', () => {
    const cost = variantCost({
      estimate: incompleteEstimate(),
      price: { amount: '0.00', currency: 'BRL' },
      estimatedMargin: none,
    })
    expect(marginUnavailableReason('estimated', cost, 'percent')).toBe('incomplete')
  })
})
