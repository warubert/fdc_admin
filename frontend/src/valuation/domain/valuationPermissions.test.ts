import { describe, expect, it } from 'vitest'
import type { Membership } from '../../identity/domain/types'
import { canReadValuation, canWriteValuation } from './valuationPermissions'

const member = (permissions: string[]) => ({ permissions }) as unknown as Membership

describe('permissões de valorização', () => {
  it('leitura exige estoque e custos', () => {
    expect(canReadValuation(member(['inventory.stock.read', 'inventory.costs.read']))).toBe(true)
    expect(canReadValuation(member(['inventory.stock.read']))).toBe(false)
    expect(canReadValuation(member(['inventory.costs.read']))).toBe(false)
    expect(canReadValuation(member([]))).toBe(false)
  })

  it('escrita exige ajuste de estoque e custos, sem exigir a leitura de estoque', () => {
    expect(canWriteValuation(member(['inventory.stock.adjust', 'inventory.costs.read']))).toBe(true)
    expect(canWriteValuation(member(['inventory.stock.adjust']))).toBe(false)
    expect(canWriteValuation(member(['inventory.costs.read']))).toBe(false)
    expect(canWriteValuation(member(['inventory.stock.read', 'inventory.costs.read']))).toBe(false)
  })
})
