import { describe, expect, it } from 'vitest'
import { buildIdentity, membership } from '../../identity/application/testing/fakeIdentityGateway'
import type { Identity } from '../../identity/domain/types'
import { identitySlice } from '../../identity/state/identitySlice'
import { sessionSlice } from '../../identity/state/sessionSlice'
import {
  conversion,
  material,
  materialDetails,
  UNITS,
} from '../application/testing/fakeMaterialGateway'
import { initialMaterialCategoriesState } from './materialCategoriesSlice'
import {
  selectCanManageMaterials,
  selectCanReadMaterials,
  selectCompatibleUnits,
  selectMaterialNotice,
  selectMaterialsBackHref,
  type MaterialsRootState,
} from './materialSelectors'
import { initialMaterialsState, type MaterialsState } from './materialsSlice'

function state(
  identity: Identity | null,
  materials: Partial<MaterialsState> = {},
): MaterialsRootState {
  return {
    session: sessionSlice.getInitialState(),
    identity: { ...identitySlice.getInitialState(), status: 'ready', identity },
    materialCategories: initialMaterialCategoriesState,
    materials: { ...initialMaterialsState, ...materials },
  }
}

const withPermissions = (permissions: string[], activeTenantId: string | null = 'tenant-a') =>
  buildIdentity({ activeTenantId, memberships: [membership({ permissions })] })

describe('permissões', () => {
  it('leitura e gestão vêm da membership ativa', () => {
    const reader = state(withPermissions(['materials.read']))
    expect(selectCanReadMaterials(reader)).toBe(true)
    expect(selectCanManageMaterials(reader)).toBe(false)
    const manager = state(withPermissions(['materials.read', 'materials.manage']))
    expect(selectCanManageMaterials(manager)).toBe(true)
    const none = state(withPermissions(['catalog.products.read']))
    expect(selectCanReadMaterials(none)).toBe(false)
    expect(selectCanManageMaterials(none)).toBe(false)
  })

  it('sem membership ativa nega tudo', () => {
    const noTenant = state(withPermissions(['materials.read', 'materials.manage'], null))
    expect(selectCanReadMaterials(noTenant)).toBe(false)
    expect(selectCanManageMaterials(noTenant)).toBe(false)
    expect(selectCanReadMaterials(state(null))).toBe(false)
  })
})

describe('derivados', () => {
  const ready = state(withPermissions(['materials.read']))

  it('compatíveis vêm das unidades e do material aberto', () => {
    const open = state(withPermissions(['materials.read']), {
      units: { ...initialMaterialsState.units, status: 'ready', items: UNITS },
      current: {
        ...initialMaterialsState.current,
        id: material().id,
        status: 'ready',
        details: materialDetails({}, [conversion()]),
      },
    })
    expect(selectCompatibleUnits(open).map((unit) => unit.code)).toEqual(['cm'])
    expect(selectCompatibleUnits(ready)).toEqual([])
  })

  it('aviso só aparece para o material criado', () => {
    const noticed = state(withPermissions(['materials.read']), {
      notice: { materialId: 'm-1', kind: 'created' },
    })
    expect(selectMaterialNotice(noticed, 'm-1')).not.toBeNull()
    expect(selectMaterialNotice(noticed, 'm-2')).toBeNull()
  })

  it('"Voltar" usa a última lista conhecida', () => {
    expect(selectMaterialsBackHref(ready)).toBe('/materiais')
    const listed = state(withPermissions(['materials.read']), {
      page: { ...initialMaterialsState.page, status: 'ready', number: 2, filter: 'inactive' },
    })
    expect(selectMaterialsBackHref(listed)).toBe('/materiais?pagina=2&estado=inativo')
  })
})
