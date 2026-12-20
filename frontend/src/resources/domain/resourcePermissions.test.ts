import { describe, expect, it } from 'vitest'
import { membership } from '../../identity/application/testing/fakeIdentityGateway'
import {
  canManageEmployees,
  canManageRates,
  canManageResources,
  canReadEmployees,
  canReadRates,
  canReadResources,
} from './resourcePermissions'

const owner = membership({
  permissions: [
    'resources.read',
    'resources.manage',
    'resources.employees.read',
    'resources.employees.manage',
    'inventory.costs.read',
  ],
})
const productionManager = membership({
  role: 'production_manager',
  isOwner: false,
  permissions: [
    'resources.read',
    'resources.manage',
    'resources.employees.read',
    'resources.employees.manage',
    'inventory.costs.read',
  ],
})
const auditor = membership({
  role: 'auditor',
  isOwner: false,
  permissions: ['resources.read', 'inventory.costs.read'],
})
const catalogManager = membership({
  role: 'catalog_manager',
  isOwner: false,
  permissions: ['catalog.products.read'],
})
const none = membership({ isOwner: false, permissions: [] })
const readNoCosts = membership({
  isOwner: false,
  permissions: ['resources.read', 'resources.manage'],
})

describe('permissões da área de recursos', () => {
  it.each([
    ['owner', owner, [true, true, true, true, true, true]],
    ['production_manager', productionManager, [true, true, true, true, true, true]],
    ['auditor', auditor, [true, false, false, false, true, false]],
    ['catalog_manager', catalogManager, [false, false, false, false, false, false]],
    ['sem permissões', none, [false, false, false, false, false, false]],
    ['sem custos', readNoCosts, [true, true, false, false, false, false]],
  ])('%s', (_, current, expected) => {
    expect([
      canReadResources(current),
      canManageResources(current),
      canReadEmployees(current),
      canManageEmployees(current),
      canReadRates(current),
      canManageRates(current),
    ]).toEqual(expected)
  })

  it('escrever taxa exige resources.manage e inventory.costs.read', () => {
    expect(canManageRates(membership({ permissions: ['resources.manage'] }))).toBe(false)
    expect(canManageRates(membership({ permissions: ['inventory.costs.read'] }))).toBe(false)
    expect(
      canManageRates(membership({ permissions: ['resources.manage', 'inventory.costs.read'] })),
    ).toBe(true)
  })

  it('ler taxa exige resources.read e inventory.costs.read', () => {
    expect(canReadRates(membership({ permissions: ['resources.read'] }))).toBe(false)
    expect(canReadRates(membership({ permissions: ['inventory.costs.read'] }))).toBe(false)
  })
})
