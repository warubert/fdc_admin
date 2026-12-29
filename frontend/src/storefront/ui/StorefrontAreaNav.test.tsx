// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderStorefront, switchStore } from './testing/renderStorefront'
import { StorefrontAreaNav } from './StorefrontAreaNav'

const navigation = vi.hoisted(() => ({ path: '/vitrine' }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => navigation.path,
}))

afterEach(cleanup)

const links = () =>
  within(screen.getByRole('navigation', { name: 'Seções da vitrine' })).getAllByRole('link')

describe('StorefrontAreaNav', () => {
  it('mostra as sete seções e marca a atual', async () => {
    navigation.path = '/vitrine/paginas/abc'
    await renderStorefront(<StorefrontAreaNav />)
    expect(links().map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Produtos publicados', '/vitrine'],
      ['Informações', '/vitrine/informacoes'],
      ['Páginas', '/vitrine/paginas'],
      ['Banners', '/vitrine/banners'],
      ['Coleções', '/vitrine/colecoes'],
      ['Homepage', '/vitrine/homepage'],
      ['Configurações', '/vitrine/configuracoes'],
    ])
    expect(
      links().filter((link) => link.getAttribute('aria-current') === 'page')[0].textContent,
    ).toBe('Páginas')
  })

  it('"Produtos publicados" só fica ativo em /vitrine', async () => {
    navigation.path = '/vitrine'
    await renderStorefront(<StorefrontAreaNav />)
    expect(
      links()
        .filter((link) => link.getAttribute('aria-current') === 'page')
        .map((link) => link.textContent),
    ).toEqual(['Produtos publicados'])
  })

  it('carrega o fuso uma vez por loja', async () => {
    const { store, storefrontGateway } = await renderStorefront(<StorefrontAreaNav />)
    await waitFor(() => expect(store.getState().storefront.settings.status).toBe('ready'))
    expect(storefrontGateway.calls.getSettings).toHaveLength(1)
    await switchStore(store)
    await waitFor(() => expect(storefrontGateway.calls.getSettings).toHaveLength(2))
  })

  it('sem permissão de leitura não mostra nem consulta', async () => {
    const { storefrontGateway } = await renderStorefront(<StorefrontAreaNav />, {
      permissions: [],
    })
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(storefrontGateway.calls.getSettings).toHaveLength(0)
  })
})
