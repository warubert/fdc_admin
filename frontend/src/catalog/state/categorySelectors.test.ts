import { describe, expect, it } from 'vitest'
import { buildIdentity, membership } from '../../identity/application/testing/fakeIdentityGateway'
import { identitySlice } from '../../identity/state/identitySlice'
import { sessionSlice } from '../../identity/state/sessionSlice'
import type { Identity } from '../../identity/domain/types'
import { category } from '../application/testing/fakeCategoryGateway'
import type { Category } from '../domain/category'
import { initialCategoriesState } from './categoriesSlice'
import {
  selectCanReadCategories,
  selectCanWriteCategories,
  selectCategoryIndex,
  selectCategoryPage,
  selectCategoryParentLabels,
  type CatalogRootState,
} from './categorySelectors'

function state(
  identity: Identity | null,
  { page = [], index = [] }: { page?: Category[]; index?: Category[] } = {},
): CatalogRootState {
  return {
    session: sessionSlice.getInitialState(),
    identity: { ...identitySlice.getInitialState(), status: 'ready', identity },
    categories: {
      page: { ...initialCategoriesState.page, status: 'ready', items: page },
      index: { ...initialCategoriesState.index, status: 'ready', items: index },
    },
  }
}

const withPermissions = (permissions: string[], activeTenantId: string | null = 'tenant-a') =>
  buildIdentity({ activeTenantId, memberships: [membership({ permissions })] })

describe('permissões', () => {
  it('leitura e escrita vêm da membership ativa', () => {
    const reader = state(withPermissions(['catalog.products.read']))
    expect(selectCanReadCategories(reader)).toBe(true)
    expect(selectCanWriteCategories(reader)).toBe(false)

    const writer = state(withPermissions(['catalog.products.read', 'catalog.products.write']))
    expect(selectCanWriteCategories(writer)).toBe(true)

    const none = state(withPermissions(['inventory.stock.read']))
    expect(selectCanReadCategories(none)).toBe(false)
  })

  it('sem loja ativa ou sem identidade, nada é permitido', () => {
    const noTenant = state(
      withPermissions(['catalog.products.read', 'catalog.products.write'], null),
    )
    expect(selectCanReadCategories(noTenant)).toBe(false)
    expect(selectCanWriteCategories(noTenant)).toBe(false)
    expect(selectCanReadCategories(state(null))).toBe(false)
  })
})

describe('página e índice', () => {
  it('expõem as partes do slice', () => {
    const current = state(null, { page: [category('a')], index: [category('b')] })
    expect(selectCategoryPage(current).items).toEqual([category('a')])
    expect(selectCategoryIndex(current).items).toEqual([category('b')])
  })
})

describe('selectCategoryParentLabels', () => {
  const page = [
    category('camisetas', 'Camisetas', 'roupas'),
    category('roupas', 'Roupas'),
    category('orfa', 'Órfã', 'sumiu'),
  ]
  const index = [category('roupas', 'Roupas'), category('camisetas', 'Camisetas', 'roupas')]

  it('resolve o rótulo do pai de cada item da página pelo índice', () => {
    const labels = selectCategoryParentLabels(state(null, { page, index }))
    expect(labels).toEqual({
      camisetas: { kind: 'named', name: 'Roupas' },
      roupas: { kind: 'none' },
      orfa: { kind: 'unknown' },
    })
  })

  it('é memoizado enquanto página e índice não mudam', () => {
    const current = state(null, { page, index })
    expect(selectCategoryParentLabels(current)).toBe(selectCategoryParentLabels(current))
  })
})
