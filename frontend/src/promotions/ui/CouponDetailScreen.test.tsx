// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  coupon,
  couponFail,
  COUPON_ID,
  COUPON_NOW,
  couponOk,
  createFakePromotionsGateway,
} from '../application/testing/fakePromotionsGateway'
import type { Coupon } from '../domain/coupon'
import { CouponDetailScreen } from './CouponDetailScreen'
import { READ, renderPromotions, switchStore } from './testing/renderPromotions'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({ cupomId: COUPON_ID }),
  usePathname: () => `/cupons/${COUPON_ID}`,
}))
afterEach(cleanup)

const full = coupon({
  startsAt: COUPON_NOW - 60,
  expiresAt: COUPON_NOW + 3600,
  usageLimit: 100,
  perCustomerLimit: 1,
  priority: 7,
  redemptionCount: 3,
})

async function show(resource: Coupon = full, options: Parameters<typeof renderPromotions>[1] = {}) {
  const promotionsGateway = createFakePromotionsGateway()
  promotionsGateway.respond('getCoupon', couponOk(resource))
  return renderPromotions(<CouponDetailScreen />, { promotionsGateway, ...options })
}
const save = () => screen.findByRole('button', { name: 'Salvar cupom' })
const limit = () => screen.findByRole('textbox', { name: 'Limite total de usos (opcional)' })
const ARCHIVE_TEXT = 'O cupom deixa de valer e o código não poderá ser usado de novo.'

describe('CouponDetailScreen', () => {
  it('editar um campo envia todos os outros, com a prioridade que a tela não mostra', async () => {
    const { user, promotionsGateway } = await show()
    const stored = { ...full, usageLimit: 200 }
    promotionsGateway.respond('saveCoupon', couponOk(stored))
    expect(await screen.findByRole('heading', { name: 'BEMVINDO10' })).toBeTruthy()
    expect(screen.getByText('3 de 100')).toBeTruthy()
    fireEvent.change(await limit(), { target: { value: '200' } })
    await user.click(await save())
    const { id, redemptionCount } = stored
    const [[sentId, sent]] = promotionsGateway.calls.saveCoupon as [string, object][]
    expect(sentId).toBe(COUPON_ID)
    expect({ id, redemptionCount, ...sent }).toEqual(stored)
    expect(await screen.findByText('Cupom salvo.')).toBeTruthy()
    expect(screen.getByText('3 de 200')).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/prioridade/i)
  })

  it('explica a contagem de usos', async () => {
    await show()
    expect(
      await screen.findByText(/não conta os usos devolvidos por pedido cancelado ou vencido/i),
    ).toBeTruthy()
  })

  it('409 ao salvar aponta o código', async () => {
    const { user, promotionsGateway } = await show()
    promotionsGateway.respond('saveCoupon', couponFail('conflict'))
    await user.click(await save())
    expect(await screen.findByText(/Já existe um cupom com este código/)).toBeTruthy()
  })

  it('arquiva com confirmação e fica só para leitura, com o foco no aviso', async () => {
    const { user, promotionsGateway } = await show()
    promotionsGateway.respond('archiveCoupon', couponOk({ ...full, status: 'archived' }))
    await user.click(await screen.findByRole('button', { name: 'Arquivar cupom…' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Arquivar o cupom?' }))
    expect(dialog.getByText(ARCHIVE_TEXT)).toBeTruthy()
    await user.click(dialog.getByRole('button', { name: 'Cancelar' }))
    expect(promotionsGateway.calls.archiveCoupon).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Arquivar cupom…' }))
    await user.click(screen.getByRole('button', { name: 'Arquivar' }))
    const notice = await screen.findByText('Cupom arquivado: só para leitura.')
    await waitFor(() => expect(document.activeElement).toBe(notice))
    expect(promotionsGateway.calls.archiveCoupon).toEqual([[COUPON_ID]])
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('a recusa ao arquivar fica no diálogo', async () => {
    const { user, promotionsGateway } = await show()
    promotionsGateway.respond('archiveCoupon', couponFail('unavailable'))
    await user.click(await screen.findByRole('button', { name: 'Arquivar cupom…' }))
    await user.click(screen.getByRole('button', { name: 'Arquivar' }))
    const dialog = within(screen.getByRole('dialog'))
    expect((await dialog.findByRole('alert')).textContent).toMatch(/Serviço indisponível/)
  })

  it('arquivado em outra sessão: o 404 ao salvar relê e mostra só a leitura', async () => {
    const { user, promotionsGateway } = await show()
    await save()
    promotionsGateway.respond('saveCoupon', couponFail('not_found'))
    promotionsGateway.respond('getCoupon', couponOk({ ...full, status: 'archived' }))
    await user.click(await save())
    expect(await screen.findByText('Cupom arquivado: só para leitura.')).toBeTruthy()
    expect((await screen.findByRole('alert')).textContent).toMatch(/não foi salvo/)
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it.each([
    [full, READ],
    [{ ...full, status: 'archived' as const }, undefined],
  ])('auditor e cupom arquivado: todos os dados, sem ações', async (resource, permissions) => {
    await show(resource, { permissions })
    for (const text of ['10%', '3 de 100', '28/12/2026, 23:36', '29/12/2026, 00:37', '1']) {
      expect(await screen.findByText(text)).toBeTruthy()
    }
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('404 mostra "Cupom não encontrado."', async () => {
    const promotionsGateway = createFakePromotionsGateway()
    promotionsGateway.respond('getCoupon', couponFail('not_found'))
    await renderPromotions(<CouponDetailScreen />, { promotionsGateway })
    expect(await screen.findByText('Cupom não encontrado.')).toBeTruthy()
  })

  it('403 ao salvar tem mensagem', async () => {
    const { user, promotionsGateway } = await show()
    promotionsGateway.respond('saveCoupon', couponFail('forbidden'))
    await user.click(await save())
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Você não tem permissão para esta ação.',
    )
  })

  it('troca de loja descarta o cupom aberto', async () => {
    const { store, promotionsGateway } = await show()
    await save()
    promotionsGateway.respond('getCoupon', couponFail('not_found'))
    await switchStore(store)
    expect(await screen.findByText('Cupom não encontrado.')).toBeTruthy()
    expect(screen.queryByText('BEMVINDO10')).toBeNull()
    expect(store.getState().promotions.coupon.data).toBeNull()
  })
})
