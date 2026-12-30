// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  banner,
  BANNER_ID,
  bannerWithImage,
  contentFail,
  contentOk,
  createFakeContentGateway,
} from '../application/testing/fakeContentGateway'
import { BannerCreateScreen } from './BannerCreateScreen'
import { BannerDetailScreen } from './BannerDetailScreen'
import { READ, READ_MANAGE, renderContent } from './testing/renderContent'

const navigation = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: {} as Record<string, string>,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useParams: () => navigation.params,
  usePathname: () => '/vitrine/banners',
}))

beforeEach(() => {
  navigation.router.push.mockReset()
  navigation.params = { bannerId: BANNER_ID }
})
afterEach(cleanup)

const objectUrls = { create: () => 'blob:1', revoke: () => {} }

async function show(resource = banner(), permissions = READ_MANAGE) {
  const contentGateway = createFakeContentGateway()
  contentGateway.respond('getBanner', contentOk(resource))
  return renderContent(<BannerDetailScreen />, {
    contentGateway,
    permissions,
    deps: { objectUrls },
  })
}

const PLACEMENT_WARNING = /A posição não tem rascunho/
const placement = () => screen.findByRole('combobox', { name: 'Posição' })

const fill = (name: string, value: string) =>
  fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } })

describe('BannerCreateScreen', () => {
  async function create() {
    const rendered = await renderContent(<BannerCreateScreen />)
    fill('Título', 'Liquidação')
    return rendered
  }

  it('cria e navega ao detalhe', async () => {
    const { user, contentGateway } = await create()
    await user.click(screen.getByRole('button', { name: 'Criar banner' }))
    expect(contentGateway.calls.createBanner).toHaveLength(1)
    expect(navigation.router.push).toHaveBeenCalledWith(`/vitrine/banners/${BANNER_ID}`)
  })

  it('cria um banner do topo da loja, com a explicação da posição', async () => {
    const { user, contentGateway } = await create()
    expect(screen.queryByText(/atrás do logo em todas as páginas/)).toBeNull()
    await user.selectOptions(await placement(), 'store_header')
    const help = screen.getByText(/atrás do logo em todas as páginas/)
    expect(help.textContent).toMatch(/título serve de texto alternativo/)
    expect(help.textContent).toMatch(/vale o primeiro na ordem/)
    expect((await placement()).getAttribute('aria-describedby')).toBe(help.id)
    expect(screen.queryByText(PLACEMENT_WARNING)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Criar banner' }))
    expect(contentGateway.calls.createBanner[0][0]).toMatchObject({ placement: 'store_header' })
  })

  it('criação ambígua mostra a mensagem e não reenvia', async () => {
    const { user, contentGateway } = await create()
    contentGateway.respond('createBanner', contentFail('network'))
    await user.click(screen.getByRole('button', { name: 'Criar banner' }))
    expect(
      await screen.findByText(/Não foi possível confirmar a criação\. Confira a lista de banners/),
    ).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ir para a lista' }).getAttribute('href')).toBe(
      '/vitrine/banners',
    )
    expect(contentGateway.calls.createBanner).toHaveLength(1)
    expect(contentGateway.calls.listBanners).toHaveLength(1)
  })

  it('depois da criação ambígua, só envia de novo quem confirma ter conferido a lista', async () => {
    const { user, contentGateway } = await create()
    contentGateway.respond('createBanner', contentFail('network'))
    await user.click(screen.getByRole('button', { name: 'Criar banner' }))
    await screen.findByText(/Não foi possível confirmar a criação/)
    expect(screen.getByRole('button', { name: 'Criar banner' })).toHaveProperty('disabled', true)
    expect(screen.getByRole('textbox', { name: 'Título' })).toHaveProperty('value', 'Liquidação')
    contentGateway.respond('createBanner', contentOk(banner()))
    await user.click(screen.getByRole('button', { name: 'Já conferi a lista' }))
    expect(screen.queryByText(/Não foi possível confirmar a criação/)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Criar banner' }))
    expect(contentGateway.calls.createBanner).toHaveLength(2)
  })

  it('aponta destino inválido sem enviar', async () => {
    const { user, contentGateway } = await create()
    fill('Destino', 'www.x.com')
    await user.click(screen.getByRole('button', { name: 'Criar banner' }))
    expect(screen.getByRole('textbox', { name: 'Destino' }).getAttribute('aria-invalid')).toBe(
      'true',
    )
    expect(contentGateway.calls.createBanner).toHaveLength(0)
  })
})

describe('BannerDetailScreen', () => {
  it('sem imagem, publicar e agendar ficam indisponíveis com a explicação', async () => {
    await show()
    expect(await screen.findByRole('button', { name: 'Publicar' })).toHaveProperty('disabled', true)
    expect(screen.getByRole('button', { name: 'Agendar…' })).toHaveProperty('disabled', true)
    expect(screen.getByText('Envie uma imagem para publicar ou agendar.')).toBeTruthy()
  })

  it('com imagem, mostra a prévia e publica', async () => {
    const { user, contentGateway } = await show(bannerWithImage())
    const resource = bannerWithImage({
      status: 'published',
      published: bannerWithImage().draft,
    })
    contentGateway.respond('publishBanner', contentOk(resource))
    expect(await screen.findByRole('img', { name: 'Imagem do rascunho do banner' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Publicar' }))
    const block = within(screen.getByRole('region', { name: 'Publicado' }))
    expect(await block.findByText('Enviada em 28/12/2026, 23:37')).toBeTruthy()
  })

  it.each(['published', 'scheduled'] as const)(
    'avisa antes de salvar que a posição de um banner %s muda na hora',
    async (status) => {
      const published = bannerWithImage({ status, published: bannerWithImage().draft })
      const { user, contentGateway } = await show(published)
      await placement()
      expect(screen.queryByText(PLACEMENT_WARNING)).toBeNull()
      await user.selectOptions(await placement(), 'store_header')
      expect(screen.getByText(PLACEMENT_WARNING)).toBeTruthy()
      contentGateway.respond('saveBanner', contentOk({ ...published, placement: 'store_header' }))
      await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }))
      expect(contentGateway.calls.saveBanner[0][1]).toMatchObject({ placement: 'store_header' })
      await waitFor(() => expect(screen.queryByText(PLACEMENT_WARNING)).toBeNull())
    },
  )

  it('em rascunho, mudar a posição não mostra o aviso', async () => {
    const { user } = await show()
    await user.selectOptions(await placement(), 'store_header')
    expect(screen.queryByText(PLACEMENT_WARNING)).toBeNull()
  })

  it('409 banner_image_required usa a mesma mensagem', async () => {
    const { user, contentGateway } = await show(bannerWithImage())
    contentGateway.respond(
      'publishBanner',
      contentFail('conflict', { reason: 'banner_image_required' }),
    )
    await user.click(await screen.findByRole('button', { name: 'Publicar' }))
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Envie uma imagem para publicar ou agendar.',
    )
  })

  it('auditor só lê e vê a imagem', async () => {
    await show(bannerWithImage(), READ)
    expect(await screen.findByRole('img')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('404 mostra "Banner não encontrado."', async () => {
    const contentGateway = createFakeContentGateway()
    contentGateway.respond('getBanner', contentFail('not_found'))
    await renderContent(<BannerDetailScreen />, { contentGateway })
    expect(await screen.findByText('Banner não encontrado.')).toBeTruthy()
  })
})
