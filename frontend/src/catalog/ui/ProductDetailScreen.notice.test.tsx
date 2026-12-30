// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createProduct } from '../application/productThunks'
import { createFakeProductGateway, PRODUCT_ID } from '../application/testing/fakeProductGateway'
import { ProductDetailScreen } from './ProductDetailScreen'
import { renderProducts, resetNavigation, type ProductsNavigation } from './testing/renderProducts'
import { UnsavedChangesProvider } from '../../identity/ui/UnsavedChanges'

const navigation = vi.hoisted((): ProductsNavigation => ({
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

beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID }))
afterEach(cleanup)

describe('ProductDetailScreen — aviso de criação', () => {
  it('mostra "Produto criado." uma única vez', async () => {
    const productGateway = createFakeProductGateway()
    const { store, unmount, rerender } = await renderProducts(<p>lista</p>, { productGateway })
    await act(() =>
      store.dispatch(
        createProduct({
          name: 'Camiseta básica',
          slug: null,
          description: null,
          price: null,
          requiresHeight: true,
          package: null,
        }),
      ),
    )
    rerender(
      <UnsavedChangesProvider>
        <ProductDetailScreen />
      </UnsavedChangesProvider>,
    )
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Produto criado.'))
    expect(store.getState().products.notice).toBeNull()

    // Voltar à página (ou recarregá-la) não repete o aviso.
    unmount()
    const again = await renderProducts(<ProductDetailScreen />, { productGateway })
    await screen.findByRole('heading', { level: 1, name: 'Camiseta básica' })
    expect(screen.getByRole('status').textContent).toBe('')
    again.unmount()
  })

  it('aviso de outro produto não aparece', async () => {
    const productGateway = createFakeProductGateway({
      create: { ok: true, value: { id: 'outro' } },
    })
    const { store, rerender } = await renderProducts(<p>lista</p>, { productGateway })
    await act(() =>
      store.dispatch(
        createProduct({
          name: 'X',
          slug: null,
          description: null,
          price: null,
          requiresHeight: true,
          package: null,
        }),
      ),
    )
    rerender(
      <UnsavedChangesProvider>
        <ProductDetailScreen />
      </UnsavedChangesProvider>,
    )
    await screen.findByRole('heading', { level: 1, name: 'Camiseta básica' })
    expect(screen.getByRole('status').textContent).toBe('')
    expect(store.getState().products.notice).toEqual({ productId: 'outro', kind: 'created' })
  })
})
