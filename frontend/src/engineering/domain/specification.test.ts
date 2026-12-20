import { describe, expect, it } from 'vitest'
import {
  canCreateVersion,
  currentFirst,
  isEditable,
  type SpecificationVersionSummary,
} from './specification'

const summary = (
  id: string,
  status: SpecificationVersionSummary['status'],
  versionNumber = 1,
): SpecificationVersionSummary => ({
  id,
  variantId: 'v1',
  versionNumber,
  status,
  revision: 1,
  origin: 'empty',
  sourceVersionId: null,
  notes: null,
  createdAt: '2026-12-01T10:00:00Z',
  approvedAt: null,
  obsoletedAt: null,
})

describe('isEditable', () => {
  it('só o rascunho é editável', () => {
    expect(isEditable({ status: 'draft' })).toBe(true)
    expect(isEditable({ status: 'approved' })).toBe(false)
    expect(isEditable({ status: 'obsolete' })).toBe(false)
  })
})

describe('canCreateVersion', () => {
  it('variante arquivada não recebe versão', () => {
    expect(canCreateVersion('archived', [])).toBe('archived')
  })

  it('rascunho na lista impede nova versão', () => {
    expect(canCreateVersion('active', [summary('a', 'approved'), summary('b', 'draft', 2)])).toBe(
      'draft_open',
    )
  })

  it('arquivada tem precedência sobre rascunho aberto', () => {
    expect(canCreateVersion('archived', [summary('b', 'draft')])).toBe('archived')
  })

  it('sem rascunho e variante ativa: ok', () => {
    expect(canCreateVersion('active', [summary('a', 'approved'), summary('c', 'obsolete')])).toBe(
      'ok',
    )
    expect(canCreateVersion('active', [])).toBe('ok')
  })
})

describe('currentFirst', () => {
  const list = [summary('a', 'obsolete', 1), summary('b', 'approved', 2), summary('c', 'draft', 3)]

  it('coloca a vigente no topo e preserva a ordem do resto', () => {
    expect(currentFirst(list, 'b').map((item) => item.id)).toEqual(['b', 'a', 'c'])
  })

  it('sem vigente, mantém a ordem', () => {
    expect(currentFirst(list, null).map((item) => item.id)).toEqual(['a', 'b', 'c'])
  })

  it('não muta a entrada', () => {
    const copy = [...list]
    currentFirst(list, 'c')
    expect(list).toEqual(copy)
  })
})
