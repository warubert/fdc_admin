import { describe, expect, it } from 'vitest'
import type { Membership } from '../../identity/domain/types'
import { canManageSpecifications, canReadSpecifications } from './engineeringPermissions'

const member = (permissions: string[]) => ({ permissions }) as unknown as Membership

const OWNER = ['catalog.products.read', 'engineering.read', 'engineering.manage']
const AUDITOR = ['catalog.products.read', 'engineering.read']

describe('permissões de ficha técnica', () => {
  it('owner e production_manager leem e gerenciam', () => {
    expect(canReadSpecifications(member(OWNER))).toBe(true)
    expect(canManageSpecifications(member(OWNER))).toBe(true)
  })

  it('auditor só lê', () => {
    expect(canReadSpecifications(member(AUDITOR))).toBe(true)
    expect(canManageSpecifications(member(AUDITOR))).toBe(false)
  })

  it('catalog_manager não tem engenharia', () => {
    const catalog = member(['catalog.products.read', 'catalog.products.manage'])
    expect(canReadSpecifications(catalog)).toBe(false)
    expect(canManageSpecifications(catalog)).toBe(false)
  })

  it('exige leitura do catálogo', () => {
    expect(canReadSpecifications(member(['engineering.read']))).toBe(false)
    expect(canManageSpecifications(member(['engineering.read', 'engineering.manage']))).toBe(false)
  })

  it('membership vazia não pode nada', () => {
    expect(canReadSpecifications(member([]))).toBe(false)
    expect(canManageSpecifications(member([]))).toBe(false)
  })
})
