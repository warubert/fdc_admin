// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import { category } from '../application/testing/fakeCategoryGateway'
import {
  createFakeProductGateway,
  failResult,
  okResult,
  PRODUCT_ID,
  type FakeProductResponses,
} from '../application/testing/fakeProductGateway'
import type { Category } from '../domain/category'
import { ProductCategoriesSection } from './ProductCategoriesSection'
import { READ, renderProducts } from './testing/renderProducts'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  usePathname: () => '/produtos/p1',
}))

afterEach(cleanup)

const EDIT = 'Editar categorias'

async function setup(
  listCategories: FakeProductResponses['listCategories'],
  { permissions, onEdit = vi.fn() }: { permissions?: string[]; onEdit?: () => void } = {},
) {
  const productGateway = createFakeProductGateway({ listCategories })
  const rendered = await renderProducts(
    <ProductCategoriesSection productId={PRODUCT_ID} canWrite={!permissions} onEdit={onEdit} />,
    { productGateway, ...(permissions && { permissions }) },
  )
  return { ...rendered, onEdit }
}

describe('ProductCategoriesSection', () => {
  it('consulta as associadas e mostra os nomes na ordem recebida', async () => {
    const { productGateway } = await setup(
      okResult([category('r', 'Roupas'), category('c', 'Camisetas')]),
    )
    const items = await screen.findAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(['Roupas', 'Camisetas'])
    expect(productGateway.calls.listCategories[0].id).toBe(PRODUCT_ID)
    expect(screen.getByRole('region', { name: 'Categorias' })).toBeTruthy()
  })

  it('sem associadas mostra o aviso', async () => {
    await setup(okResult([]))
    expect(await screen.findByText('Nenhuma categoria associada.')).toBeTruthy()
  })

  it('carregando não oferece a edição', async () => {
    const pending = deferred<Result<Category[]>>()
    await setup(() => pending.promise)
    expect(await screen.findByText('Carregando categorias…')).toBeTruthy()
    expect(screen.queryByRole('button', { name: EDIT })).toBeNull()
    await act(async () => pending.resolve(okResult([])))
  })

  it('falha mostra "Tentar novamente" e não oferece a edição', async () => {
    const { user, productGateway } = await setup(failResult('unavailable'))
    expect(
      await screen.findByText(
        'Serviço temporariamente indisponível. Tente novamente em instantes.',
      ),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: EDIT })).toBeNull()
    productGateway.respond('listCategories', okResult([category('r', 'Roupas')]))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByText('Roupas')).toBeTruthy()
    expect(screen.getByRole('button', { name: EDIT })).toBeTruthy()
  })

  it('"Editar categorias" com escrita e leitura pronta', async () => {
    const { user, onEdit } = await setup(okResult([]))
    await user.click(await screen.findByRole('button', { name: EDIT }))
    expect(onEdit).toHaveBeenCalledTimes(1)
  })

  it('sem escrita não oferece a edição', async () => {
    await setup(okResult([category('r', 'Roupas')]), { permissions: READ })
    await screen.findByText('Roupas')
    expect(screen.queryByRole('button', { name: EDIT })).toBeNull()
  })
})
