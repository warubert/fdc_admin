import { describe, expect, it } from 'vitest'
import type { Membership } from '../../identity/domain/types'
import {
  canManageProduction,
  canReadEmployees,
  canReadOutputReport,
  canReadProduction,
} from './productionPermissions'

const member = (permissions: string[]) => ({ permissions }) as unknown as Membership

describe('permissões de produção', () => {
  it('leitura exige production.read', () => {
    expect(canReadProduction(member(['production.read']))).toBe(true)
    expect(canReadProduction(member(['production.manage']))).toBe(false)
  })

  it('escrita exige leitura e gestão', () => {
    expect(canManageProduction(member(['production.read', 'production.manage']))).toBe(true)
    expect(canManageProduction(member(['production.manage']))).toBe(false)
    expect(canManageProduction(member(['production.read']))).toBe(false)
  })

  it('reutiliza a leitura de colaboradores', () => {
    expect(canReadEmployees(member(['resources.employees.read']))).toBe(true)
    expect(canReadEmployees(member([]))).toBe(false)
  })
})

describe('relatório de produção', () => {
  it('exige só production.read', () => {
    expect(canReadOutputReport(member(['production.read']))).toBe(true)
    expect(canReadOutputReport(member(['costing.read']))).toBe(false)
  })
})
