import { describe, expect, it } from 'vitest'
import type { Membership } from '../../identity/domain/types'
import {
  canManageCosting,
  canReadCosting,
  canReadCostReports,
  canSeeActualCost,
  canSeeVariantCost,
} from './costingPermissions'

const member = (permissions: string[]) => ({ permissions }) as unknown as Membership

describe('permissões de custeio', () => {
  it('costing.read lê e não gerencia', () => {
    expect(canReadCosting(member(['costing.read']))).toBe(true)
    expect(canManageCosting(member(['costing.read']))).toBe(false)
  })

  it('gerenciar exige leitura e gerência', () => {
    expect(canManageCosting(member(['costing.read', 'costing.manage']))).toBe(true)
    expect(canManageCosting(member(['costing.manage']))).toBe(false)
  })

  it('o custo da variante exige leitura do catálogo e de custeio', () => {
    expect(canSeeVariantCost(member(['catalog.products.read', 'costing.read']))).toBe(true)
    expect(canSeeVariantCost(member(['costing.read']))).toBe(false)
    expect(canSeeVariantCost(member(['catalog.products.read']))).toBe(false)
  })

  it('membership vazia não pode nada', () => {
    expect(canReadCosting(member([]))).toBe(false)
    expect(canManageCosting(member([]))).toBe(false)
    expect(canSeeVariantCost(member([]))).toBe(false)
  })
})

describe('custo real e relatórios', () => {
  it.each([
    [['costing.read', 'production.read'], true],
    [['costing.read'], false],
    [['production.read'], false],
    [[], false],
  ])('%j → %s', (permissions, expected) => {
    expect(canSeeActualCost(member(permissions))).toBe(expected)
    expect(canReadCostReports(member(permissions))).toBe(expected)
  })
})
