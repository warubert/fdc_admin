// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { okResult as catalogOk } from '../../catalog/application/testing/fakeCategoryGateway'
import {
  createFakeVariantGateway,
  variant,
} from '../../catalog/application/testing/fakeVariantGateway'
import { material } from '../../materials/application/testing/fakeMaterialGateway'
import {
  MATERIAL_A,
  NEW_VERSION_ID,
  summary,
  VERSION_ID,
  version,
} from '../application/testing/fakeSpecificationGateway'
import type { SpecificationVersion } from '../domain/specification'
import { SpecificationVersionScreen } from './SpecificationVersionScreen'
import {
  ALL,
  PRODUCT_ID,
  renderEngineering,
  resetNavigation,
  VARIANT_ID,
  type EngineeringNavigation,
} from './testing/renderEngineering'
import {
  approvedVersion,
  draftVersion,
  obsoleteVersion,
  versionScreenGateways,
} from './testing/versionScreenFixtures'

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

beforeEach(() => resetNavigation(navigation, { versaoId: VERSION_ID }))
afterEach(cleanup)

const OTHER_DRAFT = 'dddddddd-0000-4000-8000-000000000004'

async function render(
  open: SpecificationVersion,
  {
    current = null,
    listed,
    variantStatus = 'active',
    inactiveMaterial = false,
  }: {
    inactiveMaterial?: boolean
    current?: SpecificationVersion | null
    listed?: ReturnType<typeof summary>[]
    variantStatus?: 'active' | 'archived'
  } = {},
) {
  const gateways = versionScreenGateways({ open, current, listed })
  if (inactiveMaterial) {
    gateways.materialGateway.respond(
      'list',
      catalogOk([material({ id: MATERIAL_A, name: 'Tecido algodão', status: 'inactive' })]),
    )
  }
  const variantGateway = createFakeVariantGateway({
    list: catalogOk([variant({ id: VARIANT_ID, productId: PRODUCT_ID, status: variantStatus })]),
  })
  const rendered = await renderEngineering(<SpecificationVersionScreen />, {
    ...gateways,
    variantGateway,
    permissions: ALL,
  })
  await screen.findByRole('heading', { name: /Versão 2/ })
  return { ...rendered, ...gateways }
}

describe('SpecificationVersionScreen — criar revisão', () => {
  it.each([
    ['aprovada', approvedVersion],
    ['obsoleta', obsoleteVersion],
  ])('versão %s cria uma revisão com origem nela e navega para a nova', async (_, open) => {
    const { user, specificationGateway } = await render(open, {
      current: open.status === 'approved' ? open : null,
    })
    await user.click(await screen.findByRole('button', { name: 'Criar revisão' }))
    const dialog = await screen.findByRole('dialog', { name: 'Criar revisão' })
    await user.click(within(dialog).getByRole('button', { name: 'Criar rascunho' }))
    await waitFor(() => expect(navigation.router.push).toHaveBeenCalled())
    expect(specificationGateway.calls.createVersion).toEqual([
      [VARIANT_ID, 'chave-1', { sourceVersionId: VERSION_ID, notes: null }],
    ])
    expect(navigation.router.push).toHaveBeenCalledWith(
      `/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/ficha-tecnica/${NEW_VERSION_ID}`,
    )
  })

  it('nunca aparece no rascunho', async () => {
    await render(draftVersion)
    expect(screen.queryByRole('button', { name: 'Criar revisão' })).toBeNull()
  })

  it('variante arquivada: sem a ação e com a nota', async () => {
    await render(approvedVersion, { current: approvedVersion, variantStatus: 'archived' })
    await screen.findByText('Variante arquivada não recebe nova versão.')
    expect(screen.queryByRole('button', { name: 'Criar revisão' })).toBeNull()
  })

  it('rascunho aberto: sem a ação, com a nota e o link para ele', async () => {
    await render(approvedVersion, {
      current: approvedVersion,
      listed: [
        summary({ id: OTHER_DRAFT, versionNumber: 3, status: 'draft' }),
        summary({ ...approvedVersion }),
      ],
    })
    await screen.findByText('Já existe um rascunho aberto.')
    expect(screen.queryByRole('button', { name: 'Criar revisão' })).toBeNull()
    expect(
      screen.getByRole('link', { name: 'Abrir o rascunho (versão 3)' }).getAttribute('href'),
    ).toBe(`/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/ficha-tecnica/${OTHER_DRAFT}`)
  })

  it('o rascunho criado como revisão mostra a referência inativa com "(inativo)"', async () => {
    const copy = version({ ...draftVersion, origin: 'revision', sourceVersionId: VERSION_ID })
    await render(copy, { inactiveMaterial: true })
    expect(await screen.findByText('Tecido algodão (inativo)')).toBeTruthy()
  })
})
