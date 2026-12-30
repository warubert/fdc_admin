// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeStorefrontGateway,
  settings,
  storefrontFail,
  storefrontOk,
} from '../../storefront/application/testing/fakeStorefrontGateway'
import {
  couponFail,
  COUPON_ID,
  COUPON_NOW,
  couponOk,
  createFakePromotionsGateway,
} from '../application/testing/fakePromotionsGateway'
import { CouponCreateScreen } from './CouponCreateScreen'
import { READ, renderPromotions, switchStore } from './testing/renderPromotions'

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/cupons/novo',
}))

beforeEach(() => router.push.mockReset())
afterEach(cleanup)

const codeField = () => screen.findByRole('textbox', { name: 'Código' })
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } })
const submit = () => screen.getByRole('button', { name: 'Criar cupom' })

async function show(options: Parameters<typeof renderPromotions>[1] = {}) {
  const promotionsGateway = createFakePromotionsGateway()
  const rendered = await renderPromotions(<CouponCreateScreen />, { promotionsGateway, ...options })
  return rendered
}
async function filled(options: Parameters<typeof renderPromotions>[1] = {}) {
  const rendered = await show(options)
  type(await codeField(), 'dez')
  type(screen.getByRole('textbox', { name: 'Valor (%)' }), '12,5')
  return rendered
}

describe('CouponCreateScreen', () => {
  it('cria no fuso da loja, em maiúsculas e com prioridade 0, e abre o cupom', async () => {
    const storefrontGateway = createFakeStorefrontGateway()
    storefrontGateway.respond('getSettings', storefrontOk(settings({ timezone: 'America/Manaus' })))
    const { user, promotionsGateway } = await filled({ storefrontGateway })
    type(screen.getByLabelText('Início (opcional)'), '2026-12-28T22:37')
    type(screen.getByRole('textbox', { name: 'Limite total de usos (opcional)' }), '100')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Situação' }), 'active')
    expect(screen.getAllByText('Fuso da loja: Manaus (America/Manaus).')).not.toHaveLength(0)
    await user.click(submit())
    expect(promotionsGateway.calls.createCoupon).toEqual([
      [
        {
          code: 'DEZ',
          discountType: 'percentage',
          discountValue: '12.5',
          startsAt: COUPON_NOW - 58,
          expiresAt: null,
          usageLimit: 100,
          perCustomerLimit: null,
          priority: 0,
          status: 'active',
        },
      ],
    ])
    expect(router.push).toHaveBeenCalledWith(`/cupons/${COUPON_ID}`)
  })

  it('traz os avisos e não promete o que a API não tem', async () => {
    const { user } = await show()
    await codeField()
    expect(
      screen.getByText('Com este limite, o cupom só vale para quem entrou na conta.'),
    ).toBeTruthy()
    expect(screen.getByText(/vale sobre os produtos, não sobre o frete/).textContent).toMatch(
      /frete grátis é conferido depois do desconto/,
    )
    expect(document.body.textContent).not.toMatch(/prioridade|valor mínimo|priority/i)
    await user.selectOptions(screen.getByRole('combobox', { name: 'Tipo' }), 'fixed_brl')
    expect(screen.getByRole('textbox', { name: 'Valor (R$)' })).toBeTruthy()
    const options = [...screen.getByRole('combobox', { name: 'Situação' }).children]
    expect(options.map((option) => option.textContent)).toEqual(['Rascunho', 'Ativo', 'Inativo'])
  })

  it('aponta os campos inválidos, com foco no primeiro, sem enviar', async () => {
    const { user, promotionsGateway } = await show()
    await codeField()
    await user.click(submit())
    expect(screen.getByText('Informe o código.')).toBeTruthy()
    expect(screen.getByText('Informe o valor.')).toBeTruthy()
    expect(document.activeElement).toBe(await codeField())
    expect(promotionsGateway.calls.createCoupon).toHaveLength(0)
  })

  it('data digitada pela metade é recusada, e não ignorada', async () => {
    const { user, promotionsGateway } = await filled()
    // O navegador entrega o valor vazio e marca `badInput`.
    Object.defineProperty(screen.getByLabelText('Fim (opcional)'), 'validity', {
      value: { badInput: true },
    })
    await user.click(submit())
    expect(screen.getByText('Complete a data e a hora ou limpe o campo.')).toBeTruthy()
    expect(promotionsGateway.calls.createCoupon).toHaveLength(0)
  })

  it('409 aponta o código, com foco, até que ele mude', async () => {
    const { user, promotionsGateway } = await filled()
    promotionsGateway.respond('createCoupon', couponFail('conflict'))
    await user.click(submit())
    const message = /Já existe um cupom com este código/
    expect(await screen.findByText(message)).toBeTruthy()
    const field = await codeField()
    expect(field.getAttribute('aria-invalid')).toBe('true')
    await waitFor(() => expect(document.activeElement).toBe(field))
    type(field, 'dez2')
    expect(screen.queryByText(message)).toBeNull()
    expect(router.push).not.toHaveBeenCalled()
  })

  it.each([
    ['validation', {}, 'O servidor recusou os dados. Revise os campos.'],
    ['unauthorized', {}, 'Sua sessão terminou. Entre novamente.'],
    ['unavailable', {}, 'Serviço indisponível. Tente de novo em instantes.'],
    ['unavailable', { retryAfterSeconds: 30 }, 'Muitas requisições. Tente de novo em 30 s.'],
  ] as const)('%s %j mantém o digitado', async (kind, extra, message) => {
    const { user, promotionsGateway } = await filled()
    promotionsGateway.respond('createCoupon', couponFail(kind, extra))
    await user.click(submit())
    expect((await screen.findByRole('alert')).textContent).toBe(message)
    expect(await codeField()).toHaveProperty('value', 'dez')
  })

  it('criação sem resposta não é repetida: manda conferir a lista', async () => {
    const { user, promotionsGateway } = await filled()
    promotionsGateway.respond('createCoupon', couponFail('network'))
    await user.click(submit())
    expect(await screen.findByText(/Confira a lista de cupons/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ir para a lista' }).getAttribute('href')).toBe(
      '/cupons',
    )
    expect(submit()).toHaveProperty('disabled', true)
    expect(promotionsGateway.calls.createCoupon).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Já conferi a lista' }))
    expect(submit()).toHaveProperty('disabled', false)
  })

  it('exige promotions.manage', async () => {
    await show({ permissions: READ })
    expect(screen.getByText('Você não tem permissão para acessar esta área.')).toBeTruthy()
  })

  it('sem acesso à Vitrine, o formulário diz qual fuso usa', async () => {
    await show({ permissions: ['promotions.read', 'promotions.manage'] })
    await codeField()
    expect(screen.getAllByText(/^Datas no fuso padrão, Brasília/)).toHaveLength(1)
  })

  it('sem conseguir ler o fuso, não oferece o formulário', async () => {
    const storefrontGateway = createFakeStorefrontGateway()
    storefrontGateway.respond('getSettings', storefrontFail('unavailable'))
    const { user } = await show({ storefrontGateway })
    expect((await screen.findByRole('alert')).textContent).toMatch(/fuso da loja/)
    expect(screen.queryByRole('textbox')).toBeNull()
    storefrontGateway.respond('getSettings', storefrontOk(settings()))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await codeField()).toBeTruthy()
  })

  it('troca de loja limpa o formulário e a resposta atrasada não navega', async () => {
    const { user, store, promotionsGateway } = await filled()
    let answer: (value: unknown) => void = () => {}
    promotionsGateway.respond('createCoupon', () => new Promise((resolve) => (answer = resolve)))
    await user.click(submit())
    await switchStore(store)
    answer(couponOk({ id: 'x' }))
    await waitFor(async () => expect(await codeField()).toHaveProperty('value', ''))
    expect(router.push).not.toHaveBeenCalled()
  })
})
