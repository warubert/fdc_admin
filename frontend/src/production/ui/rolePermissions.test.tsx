// @vitest-environment jsdom
// Visibilidade por permissão dos perfis nas telas de produção (ADR-003, ADR-023). A lista espelha
// as permissões que o backend entrega a cada papel; o painel decide só pelas permissões da sessão.
import { cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeProductionGateway, okResult } from '../application/testing/fakeProductionGateway'
import {
  inProgressOrder,
  ORDER_ID,
  order,
  orderSummaries,
} from '../application/testing/productionFixtures'
import { OrderScreen } from './OrderScreen'
import { OrdersScreen } from './OrdersScreen'
import { RecordsScreen } from './RecordsScreen'
import { VariantOrdersScreen } from './VariantOrdersScreen'
import {
  PRODUCT_ID,
  renderProduction,
  resetNavigation,
  VARIANT_ID,
  type ProductionNavigation,
} from './testing/renderProduction'

/** `owner`, `administrator` e `production_manager`: leitura e escrita de produção. */
const WRITER = [
  'production.read',
  'production.manage',
  'catalog.products.read',
  'materials.read',
  'resources.read',
  'inventory.stock.read',
]
const OWNER = WRITER
const ADMINISTRATOR = WRITER
const PRODUCTION_MANAGER = WRITER
const AUDITOR = WRITER.filter((permission) => permission !== 'production.manage')
const CATALOG_MANAGER = ['catalog.products.read', 'catalog.products.write']
const INVENTORY_MANAGER = [
  'catalog.products.read',
  'inventory.stock.read',
  'inventory.stock.adjust',
]
const MATERIALS_MANAGER = ['materials.read', 'materials.manage']
const PROCUREMENT_MANAGER = ['materials.read', 'inventory.stock.adjust', 'inventory.costs.read']

const navigation = vi.hoisted((): ProductionNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/producao',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { ordemId: ORDER_ID }))
afterEach(cleanup)

const NO_PERMISSION = { name: 'Você não tem permissão para acessar esta área.' }
const WRITE_BUTTONS =
  /^(Editar|Planejar|Liberar|Cancelar ordem|Iniciar produção|Pausar|Concluir ordem|Registrar)/

describe('ordem de produção por perfil', () => {
  it.each([
    ['owner', OWNER],
    ['administrator', ADMINISTRATOR],
    ['production_manager', PRODUCTION_MANAGER],
  ])('%s vê a ordem e as ações de escrita', async (_, permissions) => {
    const productionGateway = createFakeProductionGateway({ getOrder: okResult(order()) })
    await renderProduction(<OrderScreen />, { permissions, productionGateway })
    expect(await screen.findByRole('button', { name: 'Planejar' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Editar' })).toBeTruthy()
  })

  it('auditor lê a ordem sem nenhuma ação de escrita', async () => {
    const productionGateway = createFakeProductionGateway({
      getOrder: okResult(inProgressOrder()),
    })
    await renderProduction(<OrderScreen />, { permissions: AUDITOR, productionGateway })
    await screen.findByRole('heading', { name: /Ordem 7/ })
    expect(screen.queryByRole('button', { name: WRITE_BUTTONS })).toBeNull()
    expect(screen.queryByRole('button', { name: /operação/ })).toBeNull()
  })

  it.each([
    ['catalog_manager', CATALOG_MANAGER],
    ['inventory_manager', INVENTORY_MANAGER],
    ['materials_manager', MATERIALS_MANAGER],
    ['procurement_manager', PROCUREMENT_MANAGER],
  ])('%s: acesso negado por rota direta e nenhuma consulta de produção', async (_, permissions) => {
    const productionGateway = createFakeProductionGateway()
    await renderProduction(<OrderScreen />, { permissions, productionGateway })
    expect(await screen.findByRole('heading', NO_PERMISSION)).toBeTruthy()
    expect(productionGateway.calls.getOrder).toHaveLength(0)
    expect(productionGateway.calls.getAvailability).toHaveLength(0)
  })
})

describe('apontamentos por perfil', () => {
  it('production_manager registra; auditor só consulta', async () => {
    const productionGateway = createFakeProductionGateway({
      getOrder: okResult(inProgressOrder()),
    })
    await renderProduction(<RecordsScreen />, {
      permissions: PRODUCTION_MANAGER,
      productionGateway,
    })
    expect(await screen.findByRole('button', { name: 'Registrar consumo' })).toBeTruthy()
    cleanup()
    await renderProduction(<RecordsScreen />, { permissions: AUDITOR, productionGateway })
    await screen.findByRole('region', { name: 'Refugo' })
    expect(screen.queryByRole('button', { name: /^Registrar/ })).toBeNull()
  })

  it.each([
    ['catalog_manager', CATALOG_MANAGER],
    ['inventory_manager', INVENTORY_MANAGER],
    ['materials_manager', MATERIALS_MANAGER],
    ['procurement_manager', PROCUREMENT_MANAGER],
  ])('%s: acesso negado e nenhuma consulta de apontamentos', async (_, permissions) => {
    const productionGateway = createFakeProductionGateway()
    await renderProduction(<RecordsScreen />, { permissions, productionGateway })
    expect(await screen.findByRole('heading', NO_PERMISSION)).toBeTruthy()
    expect(productionGateway.calls.listRecords).toHaveLength(0)
  })
})

describe('listas por perfil', () => {
  it.each([
    ['owner', OWNER],
    ['auditor', AUDITOR],
  ])('%s vê a lista geral de ordens', async (_, permissions) => {
    const productionGateway = createFakeProductionGateway({
      listOrders: okResult(orderSummaries(2)),
    })
    await renderProduction(<OrdersScreen />, { permissions, productionGateway })
    expect(await screen.findByRole('heading', { name: 'Ordens de produção' })).toBeTruthy()
    expect(productionGateway.calls.listOrders).toHaveLength(1)
  })

  it.each([
    ['catalog_manager', CATALOG_MANAGER],
    ['inventory_manager', INVENTORY_MANAGER],
    ['materials_manager', MATERIALS_MANAGER],
    ['procurement_manager', PROCUREMENT_MANAGER],
  ])('%s: acesso negado à lista geral e à da variante, sem consultas', async (_, permissions) => {
    const productionGateway = createFakeProductionGateway()
    await renderProduction(<OrdersScreen />, { permissions, productionGateway })
    expect(await screen.findByRole('heading', NO_PERMISSION)).toBeTruthy()
    cleanup()
    resetNavigation(navigation, { produtoId: PRODUCT_ID, varianteId: VARIANT_ID })
    await renderProduction(<VariantOrdersScreen />, { permissions, productionGateway })
    expect(await screen.findByRole('heading', NO_PERMISSION)).toBeTruthy()
    expect(productionGateway.calls.listOrders).toHaveLength(0)
  })

  it('production_manager cria ordem pela variante; auditor não', async () => {
    resetNavigation(navigation, { produtoId: PRODUCT_ID, varianteId: VARIANT_ID })
    await renderProduction(<VariantOrdersScreen />, { permissions: PRODUCTION_MANAGER })
    expect(await screen.findByRole('button', { name: 'Nova ordem' })).toBeTruthy()
    cleanup()
    await renderProduction(<VariantOrdersScreen />, { permissions: AUDITOR })
    await screen.findByRole('heading', { name: /Produção/ })
    expect(screen.queryByRole('button', { name: 'Nova ordem' })).toBeNull()
  })
})
