// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  contentFail,
  contentOk,
  createFakeContentGateway,
  page,
  PAGE_ID,
  publishedPage,
} from '../application/testing/fakeContentGateway'
import { PageCreateScreen } from './PageCreateScreen'
import { PageDetailScreen } from './PageDetailScreen'
import { READ, READ_MANAGE, renderContent } from './testing/renderContent'

const navigation = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: {} as Record<string, string>,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useParams: () => navigation.params,
  usePathname: () => '/vitrine/paginas',
}))

beforeEach(() => {
  navigation.router.push.mockReset()
  navigation.params = { paginaId: PAGE_ID }
})
afterEach(cleanup)

async function show(resource = page(), permissions = READ_MANAGE) {
  const contentGateway = createFakeContentGateway()
  contentGateway.respond('getPage', contentOk(resource))
  const rendered = await renderContent(<PageDetailScreen />, {
    contentGateway,
    permissions,
    loadSettings: true,
  })
  return rendered
}

const fill = (name: string, value: string) =>
  fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } })
const dialog = () => within(screen.getByRole('dialog'))

describe('PageCreateScreen', () => {
  async function create() {
    const rendered = await renderContent(<PageCreateScreen />)
    fill('Endereço', 'sobre')
    fill('Título', 'Sobre')
    fill('Conteúdo', 'Texto')
    return rendered
  }

  it('cria e navega ao detalhe', async () => {
    const { user, contentGateway } = await create()
    await user.click(screen.getByRole('button', { name: 'Criar página' }))
    expect(contentGateway.calls.createPage).toHaveLength(1)
    expect(navigation.router.push).toHaveBeenCalledWith(`/vitrine/paginas/${PAGE_ID}`)
  })

  it('mostra o endereço repetido no campo', async () => {
    const { user, contentGateway } = await create()
    contentGateway.respond('createPage', contentFail('conflict', { reason: 'page_slug_taken' }))
    await user.click(screen.getByRole('button', { name: 'Criar página' }))
    expect(screen.getByRole('textbox', { name: 'Endereço' }).getAttribute('aria-invalid')).toBe(
      'true',
    )
    expect(screen.getByText('Já existe uma página com este endereço.')).toBeTruthy()
  })

  it('resposta ambígua relê a lista e não reenvia', async () => {
    const { user, contentGateway } = await create()
    contentGateway.respond('createPage', contentFail('network'))
    await user.click(screen.getByRole('button', { name: 'Criar página' }))
    expect(
      await screen.findByText(/Não foi possível confirmar a criação\. Confira a lista de páginas/),
    ).toBeTruthy()
    expect(contentGateway.calls.createPage).toHaveLength(1)
    expect(contentGateway.calls.listPages).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Criar página' })).toHaveProperty('disabled', true)
    await user.click(screen.getByRole('button', { name: 'Já conferi a lista' }))
    expect(screen.getByRole('button', { name: 'Criar página' })).toHaveProperty('disabled', false)
  })

  it('auditor não cria', async () => {
    await renderContent(<PageCreateScreen />, { permissions: READ })
    expect(screen.queryByRole('button', { name: 'Criar página' })).toBeNull()
  })
})

describe('Mostrar no menu (ADR-041)', () => {
  const box = () => screen.getByRole('checkbox', { name: 'Mostrar no menu' }) as HTMLInputElement

  it('nasce desmarcado e diz onde a página vai aparecer', async () => {
    const { user, contentGateway } = await renderContent(<PageCreateScreen />)
    fill('Endereço', 'guia')
    fill('Título', 'Guia')
    fill('Conteúdo', 'Texto')
    expect(box().checked).toBe(false)
    expect(screen.getByText(/aparece no rodapé/)).toBeTruthy()
    await user.click(box())
    await user.click(screen.getByRole('button', { name: 'Criar página' }))
    expect(contentGateway.calls.createPage[0][0]).toMatchObject({ showInMenu: true })
  })

  it('a troca é uma alteração a salvar e a publicar', async () => {
    const { user, contentGateway } = await show(publishedPage())
    const changed = publishedPage({ draft: { ...page().draft, showInMenu: true } })
    contentGateway.respond('savePage', contentOk(changed))
    await screen.findByRole('checkbox', { name: 'Mostrar no menu' })
    await user.click(box())
    expect(screen.getByText('Salve as alterações antes de publicar.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }))
    expect(await screen.findByText('Alterações não publicadas')).toBeTruthy()
    expect(box().checked).toBe(true)
    const published = within(screen.getByRole('region', { name: 'Publicado' }))
    expect(published.getByText('Mostrar no menu').nextElementSibling?.textContent).toBe('Não')
  })
})

describe('PageDetailScreen', () => {
  it('salva o rascunho e mostra as alterações sem mudar o publicado', async () => {
    const { user, contentGateway } = await show(publishedPage())
    const changed = publishedPage({ draft: { ...page().draft, body: 'Novo corpo' } })
    contentGateway.respond('savePage', contentOk(changed))
    await screen.findByRole('textbox', { name: 'Conteúdo' })
    fill('Conteúdo', 'Novo corpo')
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }))
    expect(await screen.findByText('Alterações não publicadas')).toBeTruthy()
    expect(
      within(screen.getByRole('region', { name: 'Publicado' })).getByText('Texto da página'),
    ).toBeTruthy()
  })

  it('bloqueia o endereço em publicada e libera após retirar', async () => {
    const { user } = await show(publishedPage())
    const slug = await screen.findByRole('textbox', { name: 'Endereço' })
    expect(slug).toHaveProperty('readOnly', true)
    expect(screen.getByText('Retire a página da vitrine para mudar o endereço.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Excluir…' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Retirar da vitrine…' }))
    await user.click(dialog().getByRole('button', { name: 'Retirar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('textbox', { name: 'Endereço' })).toHaveProperty('readOnly', false)
    expect(screen.queryByRole('button', { name: 'Retirar da vitrine…' })).toBeNull()
  })

  it('publica, agenda e exclui com confirmação', async () => {
    const { user, contentGateway } = await show()
    await user.click(await screen.findByRole('button', { name: 'Excluir…' }))
    expect(contentGateway.calls.deletePage).toHaveLength(0)
    await user.click(dialog().getByRole('button', { name: 'Excluir' }))
    await waitFor(() => expect(navigation.router.push).toHaveBeenCalledWith('/vitrine/paginas'))
    cleanup()

    const second = await show()
    await second.user.click(await screen.findByRole('button', { name: 'Agendar…' }))
    fireEvent.change(screen.getByLabelText('Início'), { target: { value: '2030-01-01T10:00' } })
    await second.user.click(dialog().getByRole('button', { name: 'Agendar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByText('Situação: Agendada')).toBeTruthy()
    await second.user.click(screen.getByRole('button', { name: 'Publicar' }))
    expect(await screen.findByText('Situação: Publicada')).toBeTruthy()
  })

  it('mostra as mensagens por motivo', async () => {
    const { user, contentGateway } = await show()
    contentGateway.respond('deletePage', contentFail('conflict', { reason: 'content_published' }))
    await user.click(await screen.findByRole('button', { name: 'Excluir…' }))
    await user.click(dialog().getByRole('button', { name: 'Excluir' }))
    expect(dialog().getByRole('alert').textContent).toBe(
      'Retire a página da vitrine antes de excluir.',
    )
  })

  it('invalid_transition mostra a mensagem depois de reler', async () => {
    const { user, contentGateway } = await show(publishedPage())
    contentGateway.respond(
      'unpublishPage',
      contentFail('conflict', { reason: 'invalid_transition' }),
    )
    await user.click(await screen.findByRole('button', { name: 'Retirar da vitrine…' }))
    await user.click(dialog().getByRole('button', { name: 'Retirar' }))
    expect(dialog().getByRole('alert').textContent).toBe('A página já está em rascunho.')
  })

  it('404 mostra "Página não encontrada."', async () => {
    const contentGateway = createFakeContentGateway()
    contentGateway.respond('getPage', contentFail('not_found'))
    await renderContent(<PageDetailScreen />, { contentGateway })
    expect(await screen.findByText('Página não encontrada.')).toBeTruthy()
  })

  it('auditor só lê', async () => {
    await show(publishedPage(), READ)
    await screen.findByText('Situação: Publicada')
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
