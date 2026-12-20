// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeSpecificationGateway,
  okResult as specificationOk,
  summary,
} from '../../engineering/application/testing/fakeSpecificationGateway'
import {
  ALL,
  READ as ENGINEERING_READ,
  renderEngineering,
  resetNavigation,
  VARIANT_ID,
  type EngineeringNavigation,
} from '../../engineering/ui/testing/renderEngineering'
import { PRODUCT_ID } from '../application/testing/fakeProductGateway'
import { ProductDetailScreen } from './ProductDetailScreen'

const navigation = vi.hoisted((): EngineeringNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/produtos',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID, varianteId: '' }))
afterEach(cleanup)

const section = () => screen.getByRole('region', { name: 'Variantes' })

describe('ProductDetailScreen — ficha técnica', () => {
  it('com engineering.read mostra o link "Ficha técnica" de cada variante, sem consultar a engenharia', async () => {
    const specificationGateway = createFakeSpecificationGateway({
      listVersions: specificationOk([summary()]),
    })
    await renderEngineering(<ProductDetailScreen />, {
      specificationGateway,
      permissions: ENGINEERING_READ,
    })
    const table = await within(await screen.findByRole('region', { name: 'Variantes' })).findByRole(
      'table',
    )
    expect(within(table).getByRole('columnheader', { name: 'Ficha técnica' })).toBeTruthy()
    const link = within(table).getByRole('link', { name: 'Ficha técnica de CAM-AZUL-M' })
    expect(link.getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/ficha-tecnica`,
    )
    for (const method of Object.keys(specificationGateway.calls) as never[]) {
      expect(specificationGateway.calls[method]).toHaveLength(0)
    }
  })

  it('sem engineering.read não há coluna nem link', async () => {
    const { specificationGateway } = await renderEngineering(<ProductDetailScreen />, {
      permissions: ['catalog.products.read'],
    })
    await screen.findByText('CAM-AZUL-M')
    expect(within(section()).queryByRole('columnheader', { name: 'Ficha técnica' })).toBeNull()
    expect(screen.queryByRole('link', { name: /Ficha técnica/ })).toBeNull()
    for (const calls of Object.values(specificationGateway.calls)) expect(calls).toHaveLength(0)
  })

  it('não regressão: preço, estoque e ativação continuam como antes, sem ficha', async () => {
    const { specificationGateway } = await renderEngineering(<ProductDetailScreen />, {
      permissions: [...ALL, 'inventory.stock.read'],
    })
    await screen.findByText('CAM-AZUL-M')
    const headers = within(section())
      .getAllByRole('columnheader')
      .map((header) => header.textContent)
    expect(headers).toEqual([
      'SKU',
      'Opções',
      'Preço',
      'Estoque',
      'Ficha técnica',
      'Estado',
      'Ações',
    ])
    expect(screen.getByRole('button', { name: 'Nova variante' })).toBeTruthy()
    expect(specificationGateway.calls.getCurrent).toHaveLength(0)
    expect(specificationGateway.calls.listVersions).toHaveLength(0)
  })
})
