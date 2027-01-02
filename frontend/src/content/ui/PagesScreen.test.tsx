// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  contentOk,
  createFakeContentGateway,
  page,
  publishedPage,
} from '../application/testing/fakeContentGateway'
import { PagesScreen } from './PagesScreen'
import { READ, READ_MANAGE, renderContent } from './testing/renderContent'

const navigation = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  usePathname: () => '/vitrine/paginas',
}))

beforeEach(() => {
  navigation.router.push.mockReset()
  navigation.params = new URLSearchParams()
})
afterEach(cleanup)

async function show(items = [page()], permissions = READ_MANAGE) {
  const contentGateway = createFakeContentGateway()
  contentGateway.respond('listPages', contentOk(items))
  return renderContent(<PagesScreen />, { contentGateway, permissions })
}

describe('PagesScreen', () => {
  it('lista com as colunas, o filtro e a página do endereço', async () => {
    navigation.params = new URLSearchParams('situacao=published&pagina=2')
    const { contentGateway } = await show([publishedPage()])
    const link = await screen.findByRole('link', { name: 'Trocas e devoluções' })
    expect(link.getAttribute('href')).toContain('/vitrine/paginas/')
    const row = within(link.closest('tr')!)
    expect(row.getByText('/trocas')).toBeTruthy()
    expect(row.getByText('Publicada')).toBeTruthy()
    expect(row.getByText('No ar')).toBeTruthy()
    expect(row.getByText('Rodapé')).toBeTruthy()
    expect(contentGateway.calls.listPages[0][0]).toEqual({
      status: 'published',
      limit: 25,
      offset: 25,
    })
  })

  it('mostra onde a página publicada aparece; sem publicar, em nenhum lugar', async () => {
    const published = { ...page().draft, showInMenu: true }
    await show([
      publishedPage({ id: 'a', published }),
      page({ id: 'b', draft: { ...page().draft, title: 'Rascunho', showInMenu: true } }),
    ])
    const cell = (name: string) =>
      screen.getByRole('link', { name }).closest('tr')!.querySelector('td[data-label="Aparece em"]')
        ?.textContent
    await screen.findByRole('link', { name: 'Rascunho' })
    expect(cell('Trocas e devoluções')).toBe('Menu')
    expect(cell('Rascunho')).toBe('—')
  })

  it('o filtro vai para o endereço', async () => {
    const { user } = await show()
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Situação' }), 'draft')
    expect(navigation.router.push).toHaveBeenCalledWith('/vitrine/paginas?situacao=draft', {
      scroll: false,
    })
  })

  it('vazios com e sem filtro', async () => {
    await show([])
    expect(await screen.findByText('Nenhuma página ainda.')).toBeTruthy()
    cleanup()
    navigation.params = new URLSearchParams('situacao=draft')
    await show([])
    expect(await screen.findByText('Nenhuma página com essa situação.')).toBeTruthy()
  })

  it('"Nova página" só com permissão de gestão', async () => {
    await show()
    expect(await screen.findByRole('link', { name: 'Nova página' })).toBeTruthy()
    cleanup()
    await show([page()], READ)
    await screen.findByRole('link', { name: 'Trocas e devoluções' })
    expect(screen.queryByRole('link', { name: 'Nova página' })).toBeNull()
  })
})
