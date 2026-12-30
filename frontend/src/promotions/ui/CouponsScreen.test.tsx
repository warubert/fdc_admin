// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeStorefrontGateway,
  settings,
  storefrontFail,
  storefrontOk,
} from '../../storefront/application/testing/fakeStorefrontGateway'
import {
  coupon,
  couponFail,
  COUPON_ID,
  COUPON_NOW,
  couponOk,
  createFakePromotionsGateway,
} from '../application/testing/fakePromotionsGateway'
import type { Coupon } from '../domain/coupon'
import { CouponsScreen } from './CouponsScreen'
import { READ, renderPromotions, switchStore } from './testing/renderPromotions'

const navigation = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  usePathname: () => '/cupons',
}))

beforeEach(() => {
  navigation.router.push.mockReset()
  navigation.params = new URLSearchParams()
})
afterEach(cleanup)

async function show(
  items: Coupon[] = [coupon()],
  options: Parameters<typeof renderPromotions>[1] = {},
) {
  const promotionsGateway = createFakePromotionsGateway()
  promotionsGateway.respond('listCoupons', couponOk(items))
  return renderPromotions(<CouponsScreen />, { promotionsGateway, ...options })
}
const row = async (code: string) =>
  within((await screen.findByRole('link', { name: code })).closest('tr')!)

describe('CouponsScreen', () => {
  it('mostra desconto, situação calculada, validade e usos', async () => {
    await show([
      coupon({ usageLimit: 100, redemptionCount: 3 }),
      coupon({
        id: 'b',
        code: 'TRINTA',
        discountType: 'fixed_brl',
        discountValue: '30.00',
        startsAt: COUPON_NOW + 60,
        redemptionCount: 3,
      }),
    ])
    const first = await row('BEMVINDO10')
    for (const text of ['10%', 'Ativo', 'Sem prazo', '3 de 100']) {
      expect(first.getByText(text)).toBeTruthy()
    }
    expect(screen.getByRole('link', { name: 'BEMVINDO10' }).getAttribute('href')).toBe(
      `/cupons/${COUPON_ID}`,
    )
    const second = await row('TRINTA')
    for (const text of ['R$ 30,00', 'Programado', 'A partir de 28/12/2026, 23:38', '3']) {
      expect(second.getByText(text)).toBeTruthy()
    }
  })

  it('filtra e pagina pelo endereço', async () => {
    navigation.params = new URLSearchParams('situacao=inactive&pagina=2')
    const many = Array.from({ length: 25 }, (_, index) =>
      coupon({ id: String(index), code: `C${index}` }),
    )
    const { user, promotionsGateway } = await show(many)
    await row('C0')
    expect(promotionsGateway.calls.listCoupons[0][0]).toEqual({
      status: 'inactive',
      limit: 25,
      offset: 25,
    })
    await user.click(screen.getByRole('button', { name: 'Próxima página' }))
    expect(navigation.router.push).toHaveBeenLastCalledWith('/cupons?situacao=inactive&pagina=3', {
      scroll: false,
    })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Situação' }), 'archived')
    expect(navigation.router.push).toHaveBeenLastCalledWith('/cupons?situacao=archived', {
      scroll: false,
    })
  })

  it('além do deslocamento máximo não consulta o servidor', async () => {
    navigation.params = new URLSearchParams('pagina=402')
    const { promotionsGateway } = await show()
    expect(await screen.findByText('Não há mais itens.')).toBeTruthy()
    expect(promotionsGateway.calls.listCoupons).toHaveLength(0)
  })

  it('carregando, vazio e criação por permissão', async () => {
    await show([])
    expect(await screen.findByText('Nenhum cupom ainda.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Novo cupom' }).getAttribute('href')).toBe(
      '/cupons/novo',
    )
    cleanup()
    navigation.params = new URLSearchParams('situacao=draft')
    await show([], { permissions: READ })
    expect(await screen.findByText('Nenhum cupom com essa situação.')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Novo cupom' })).toBeNull()
  })

  it.each([
    [couponFail('unavailable'), 'Serviço indisponível. Tente de novo em instantes.'],
    [
      couponFail('unavailable', { retryAfterSeconds: 30 }),
      'Muitas requisições. Tente de novo em 30 s.',
    ],
  ])('erro tem mensagem e nova tentativa', async (reply, message) => {
    const promotionsGateway = createFakePromotionsGateway()
    promotionsGateway.respond('listCoupons', reply)
    await renderPromotions(<CouponsScreen />, { promotionsGateway })
    expect((await screen.findByRole('alert')).textContent).toBe(message)
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy()
  })

  it('sem promotions.read não consulta', async () => {
    const { promotionsGateway } = await show([], { permissions: ['promotions.manage'] })
    expect(screen.getByText('Você não tem permissão para acessar esta área.')).toBeTruthy()
    expect(promotionsGateway.calls.listCoupons).toHaveLength(0)
  })

  it('usa o fuso configurado na Vitrine, carregado pela própria tela', async () => {
    const storefrontGateway = createFakeStorefrontGateway()
    storefrontGateway.respond('getSettings', storefrontOk(settings({ timezone: 'America/Manaus' })))
    await show([coupon({ expiresAt: COUPON_NOW + 60 })], { storefrontGateway })
    expect((await row('BEMVINDO10')).getByText('Até 28/12/2026, 22:38')).toBeTruthy()
    expect(screen.queryByText(/Fuso/)).toBeNull()
  })

  it('sem acesso à Vitrine, mostra as datas no fuso padrão e diz qual é', async () => {
    const { storefrontGateway } = await show([coupon({ expiresAt: COUPON_NOW + 60 })], {
      permissions: ['promotions.read'],
    })
    expect((await row('BEMVINDO10')).getByText('Até 28/12/2026, 23:38')).toBeTruthy()
    expect(
      screen.getByText(
        'Datas no fuso padrão, Brasília (America/Sao_Paulo): sem acesso à Vitrine, o painel não consegue ler o fuso da loja.',
      ),
    ).toBeTruthy()
    expect(storefrontGateway.calls.getSettings).toHaveLength(0)
  })

  it('falha ao ler o fuso não esconde a lista, mas avisa', async () => {
    const storefrontGateway = createFakeStorefrontGateway()
    storefrontGateway.respond('getSettings', storefrontFail('unavailable'))
    await show([coupon()], { storefrontGateway })
    await row('BEMVINDO10')
    expect(screen.getByText(/Não foi possível ler o fuso da loja/)).toBeTruthy()
  })

  it('troca de loja descarta a lista e ignora a resposta atrasada', async () => {
    const { store, promotionsGateway } = await show([coupon({ code: 'DAALFA' })])
    await row('DAALFA')
    promotionsGateway.respond('listCoupons', couponOk([coupon({ code: 'DABETA' })]))
    await switchStore(store)
    await row('DABETA')
    await waitFor(() => expect(screen.queryByText('DAALFA')).toBeNull())
  })
})
