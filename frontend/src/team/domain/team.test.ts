import { describe, expect, it } from 'vitest'
import {
  ASSIGNABLE_ROLES,
  canManageMember,
  isAssignableRole,
  isSelf,
  type TeamMember,
} from './team'

const member = (overrides: Partial<TeamMember> = {}): TeamMember => ({
  userId: 'u1',
  email: 'a@example.test',
  isOwner: false,
  role: 'auditor',
  permissions: [],
  ...overrides,
})

describe('papéis atribuíveis', () => {
  it('tem os 7 papéis na ordem do contrato e nunca o de proprietário', () => {
    expect(ASSIGNABLE_ROLES).toEqual([
      'administrator',
      'catalog_manager',
      'materials_manager',
      'inventory_manager',
      'procurement_manager',
      'customer_manager',
      'auditor',
    ])
  })

  it('reconhece os atribuíveis', () => {
    expect(isAssignableRole('auditor')).toBe(true)
    expect(isAssignableRole('owner')).toBe(false)
  })
})

describe('canManageMember', () => {
  it('exige gestão e um membro que não é o proprietário', () => {
    expect(canManageMember(member(), true)).toBe(true)
    expect(canManageMember(member(), false)).toBe(false)
    expect(canManageMember(member({ isOwner: true, role: 'owner' }), true)).toBe(false)
  })
})

describe('isSelf', () => {
  it('compara o id do usuário logado', () => {
    expect(isSelf(member(), 'u1')).toBe(true)
    expect(isSelf(member(), 'u2')).toBe(false)
    expect(isSelf(member(), null)).toBe(false)
  })
})
