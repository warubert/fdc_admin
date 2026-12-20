// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  failResult,
  okResult as catalogOk,
} from '../../catalog/application/testing/fakeCategoryGateway'
import { createFakeProductGateway } from '../../catalog/application/testing/fakeProductGateway'
import {
  createFakeVariantGateway,
  variant,
} from '../../catalog/application/testing/fakeVariantGateway'
import { createFakeSpecificationGateway } from '../application/testing/fakeSpecificationGateway'
import { SpecificationScreen } from './SpecificationScreen'
import {
  PRODUCT_ID,
  READ,
  renderEngineering,
  resetNavigation,
  VARIANT_ID,
  type EngineeringNavigation,
} from './testing/renderEngineering'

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

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

const UNAVAILABLE = 'Esta variante não está disponível.'

function untouched(gateway: ReturnType<typeof createFakeSpecificationGateway>) {
  for (const method of Object.keys(gateway.calls) as never[]) {
    expect(gateway.calls[method]).toHaveLength(0)
  }
}

describe('SpecificationScreen — acesso', () => {
  it('sem engineering.read: acesso negado e nenhuma consulta', async () => {
    const specificationGateway = createFakeSpecificationGateway()
    const productGateway = createFakeProductGateway()
    await renderEngineering(<SpecificationScreen />, {
      permissions: ['catalog.products.read'],
      specificationGateway,
      productGateway,
    })
    expect(await screen.findByText(/Você não tem permissão para acessar esta área/)).toBeTruthy()
    untouched(specificationGateway)
    expect(productGateway.calls.get).toHaveLength(0)
  })

  it('sem catalog.products.read: acesso negado e nenhuma consulta', async () => {
    const specificationGateway = createFakeSpecificationGateway()
    await renderEngineering(<SpecificationScreen />, {
      permissions: ['engineering.read'],
      specificationGateway,
    })
    expect(await screen.findByText(/Você não tem permissão para acessar esta área/)).toBeTruthy()
    untouched(specificationGateway)
  })

  it.each([
    ['produto fora do formato', { produtoId: 'abc', varianteId: VARIANT_ID }],
    ['variante fora do formato', { produtoId: PRODUCT_ID, varianteId: 'abc' }],
  ])('%s: indisponível, sem consulta', async (_name, ids) => {
    resetNavigation(navigation, ids)
    const specificationGateway = createFakeSpecificationGateway()
    const productGateway = createFakeProductGateway()
    await renderEngineering(<SpecificationScreen />, {
      permissions: READ,
      specificationGateway,
      productGateway,
    })
    expect(await screen.findByRole('heading', { name: UNAVAILABLE })).toBeTruthy()
    untouched(specificationGateway)
    expect(productGateway.calls.get).toHaveLength(0)
  })

  it('variante inexistente ou de outro produto: indisponível, sem consulta de engenharia', async () => {
    const specificationGateway = createFakeSpecificationGateway()
    await renderEngineering(<SpecificationScreen />, {
      permissions: READ,
      specificationGateway,
      variantGateway: createFakeVariantGateway({
        list: catalogOk([variant({ id: '99999999-9999-4999-8999-999999999999' })]),
      }),
    })
    expect(await screen.findByRole('heading', { name: UNAVAILABLE })).toBeTruthy()
    untouched(specificationGateway)
    expect(screen.getByRole('link', { name: 'Voltar aos produtos' })).toBeTruthy()
  })

  it('produto 404: indisponível', async () => {
    await renderEngineering(<SpecificationScreen />, {
      permissions: READ,
      productGateway: createFakeProductGateway({ get: failResult('not_found') }),
    })
    expect(await screen.findByRole('heading', { name: UNAVAILABLE })).toBeTruthy()
  })

  it('falha ao carregar o produto: mensagem com nova tentativa', async () => {
    const productGateway = createFakeProductGateway({ get: failResult('network') })
    const { user } = await renderEngineering(<SpecificationScreen />, {
      permissions: READ,
      productGateway,
    })
    await screen.findByRole('alert')
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    await waitFor(() => expect(productGateway.calls.get.length).toBeGreaterThan(1))
  })
})
