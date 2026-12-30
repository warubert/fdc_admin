// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  bannerWithImage,
  contentOk,
  createFakeContentGateway,
} from '../application/testing/fakeContentGateway'
import { BannersScreen } from './BannersScreen'
import { READ, READ_MANAGE, renderContent } from './testing/renderContent'

const navigation = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  usePathname: () => '/vitrine/banners',
}))

beforeEach(() => {
  navigation.router.push.mockReset()
  navigation.params = new URLSearchParams()
})
afterEach(cleanup)

async function show(items = [bannerWithImage()], permissions = READ_MANAGE) {
  const contentGateway = createFakeContentGateway()
  contentGateway.respond('listBanners', contentOk(items))
  return renderContent(<BannersScreen />, { contentGateway, permissions })
}

describe('BannersScreen', () => {
  it('lista com colunas e filtros do endereço', async () => {
    navigation.params = new URLSearchParams('situacao=scheduled&posicao=home_hero')
    const { user, contentGateway } = await show()
    const row = within((await screen.findByRole('link', { name: 'Liquidação' })).closest('tr')!)
    expect(row.getByText('Principal da home')).toBeTruthy()
    expect(row.getByText('Sim')).toBeTruthy()
    expect(contentGateway.calls.listBanners[0][0]).toMatchObject({
      status: 'scheduled',
      placement: 'home_hero',
    })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Posição' }), 'home_secondary')
    expect(navigation.router.push).toHaveBeenCalledWith(
      '/vitrine/banners?situacao=scheduled&posicao=home_secondary',
      { scroll: false },
    )
  })

  it('lista e filtra os banners do topo da loja', async () => {
    navigation.params = new URLSearchParams('posicao=store_header')
    const { contentGateway } = await show([bannerWithImage({ placement: 'store_header' })])
    const row = within((await screen.findByRole('link', { name: 'Liquidação' })).closest('tr')!)
    expect(row.getByText('Topo da loja')).toBeTruthy()
    expect(contentGateway.calls.listBanners[0][0]).toMatchObject({ placement: 'store_header' })
    expect(screen.getByRole('combobox', { name: 'Posição' })).toHaveProperty(
      'value',
      'store_header',
    )
  })

  it('vazios e criação por permissão', async () => {
    await show([])
    expect(await screen.findByText('Nenhum banner ainda.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Novo banner' })).toBeTruthy()
    cleanup()
    navigation.params = new URLSearchParams('posicao=home_hero')
    await show([], READ)
    expect(await screen.findByText('Nenhum banner com esses filtros.')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Novo banner' })).toBeNull()
  })
})
