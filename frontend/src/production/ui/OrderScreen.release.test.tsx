// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeMaterialGateway,
  material,
  okResult as materialOk,
} from '../../materials/application/testing/fakeMaterialGateway'
import {
  createFakeProductionGateway,
  failResult,
  okResult,
} from '../application/testing/fakeProductionGateway'
import {
  availability,
  availabilityLine,
  inProgressOrder,
  order,
  ORDER_ID,
  plannedOrder,
  reservation,
} from '../application/testing/productionFixtures'
import { OrderScreen } from './OrderScreen'
import {
  MANAGE,
  READ,
  renderProduction,
  resetNavigation,
  type ProductionNavigation,
} from './testing/renderProduction'

const navigation = vi.hoisted((): ProductionNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/producao',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { ordemId: ORDER_ID }))
afterEach(cleanup)

const planned = (overrides = {}) =>
  createFakeProductionGateway({
    getOrder: okResult(plannedOrder()),
    getAvailability: okResult(availability()),
    ...overrides,
  })

describe('OrderScreen — disponibilidade', () => {
  it('não consulta nem mostra disponibilidade em rascunho', async () => {
    const productionGateway = createFakeProductionGateway({ getOrder: okResult(order()) })
    await renderProduction(<OrderScreen />, { productionGateway, permissions: READ })
    await screen.findByRole('heading', { name: /Ordem 7/ })
    expect(screen.queryByRole('region', { name: 'Disponibilidade de materiais' })).toBeNull()
    expect(productionGateway.calls.getAvailability).toHaveLength(0)
  })

  it('não consulta nem mostra disponibilidade em cancelada', async () => {
    const productionGateway = createFakeProductionGateway({
      getOrder: okResult(
        order({ status: 'cancelled', cancelled: { at: '2026-12-21T10:00:00Z', reason: 'Erro' } }),
      ),
    })
    await renderProduction(<OrderScreen />, { productionGateway, permissions: READ })
    await screen.findByRole('heading', { name: /Ordem 7/ })
    expect(screen.queryByRole('region', { name: 'Disponibilidade de materiais' })).toBeNull()
    expect(productionGateway.calls.getAvailability).toHaveLength(0)
  })

  it('mostra a falta destacada e o negativo sem erro', async () => {
    await renderProduction(<OrderScreen />, {
      productionGateway: planned(),
      materialGateway: createFakeMaterialGateway({
        list: materialOk([material({ name: 'Linho' })]),
      }),
      permissions: READ,
    })
    const region = await screen.findByRole('region', { name: 'Disponibilidade de materiais' })
    const table = await within(region).findByRole('table')
    expect(within(table).getByText('−2')).toBeTruthy()
    expect(within(table).getByText('17,75')).toBeTruthy()
    expect(within(region).getByText('Falta material para liberar')).toBeTruthy()
    expect(within(region).queryByRole('alert')).toBeNull()
  })

  it('mostra "Pode ser liberada" quando liberável', async () => {
    await renderProduction(<OrderScreen />, {
      productionGateway: planned({
        getAvailability: okResult(
          availability({
            releasable: true,
            materials: [availabilityLine({ shortage: '0', availableForOrder: '3' })],
          }),
        ),
      }),
      permissions: READ,
    })
    expect(await screen.findByText('Pode ser liberada')).toBeTruthy()
  })

  it.each([
    ['liberada', plannedOrder({ status: 'released', releasedAt: '2026-12-20T13:00:00Z' })],
    ['em produção', inProgressOrder()],
  ])('ordem %s não mostra "Pode ser liberada" (PB-002 da etapa 15)', async (_, current) => {
    await renderProduction(<OrderScreen />, {
      productionGateway: planned({
        getOrder: okResult(current),
        getAvailability: okResult(
          availability({
            releasable: true,
            materials: [availabilityLine({ shortage: '0', availableForOrder: '3' })],
          }),
        ),
      }),
      permissions: READ,
    })
    const region = await screen.findByRole('region', { name: 'Disponibilidade de materiais' })
    await within(region).findByRole('table')
    expect(within(region).queryByText('Pode ser liberada')).toBeNull()
    expect(within(region).queryByText('Falta material para liberar')).toBeNull()
  })

  it('falha da consulta oferece "Tentar de novo" sem esconder a ordem', async () => {
    const productionGateway = planned({ getAvailability: failResult('unavailable') })
    await renderProduction(<OrderScreen />, { productionGateway, permissions: READ })
    const region = await screen.findByRole('region', { name: 'Disponibilidade de materiais' })
    expect(await within(region).findByRole('alert')).toBeTruthy()
    expect(screen.getByRole('heading', { name: /Ordem 7/ })).toBeTruthy()
    expect(within(region).getByRole('button', { name: 'Tentar de novo' })).toBeTruthy()
  })
})

describe('OrderScreen — reservas', () => {
  it('lista as reservas da ordem liberada', async () => {
    await renderProduction(<OrderScreen />, {
      productionGateway: createFakeProductionGateway({
        getOrder: okResult(
          plannedOrder({
            status: 'released',
            reservations: [
              reservation({ quantity: '15.75', consumedQuantity: '2' }),
              reservation({
                id: '0a1b2c3d-0000-4000-8000-0000000000d2',
                status: 'released',
                releasedAt: '2026-12-22T10:00:00Z',
              }),
            ],
          }),
        ),
      }),
      permissions: READ,
    })
    const table = await screen.findByRole('table', { name: 'Reservas' })
    expect(within(table).getByText('Ativa')).toBeTruthy()
    expect(within(table).getByText('Liberada')).toBeTruthy()
    expect(within(table).getAllByText('15,75').length).toBe(2)
  })
})

describe('OrderScreen — liberar', () => {
  it('só aparece na planejada, com production.manage', async () => {
    await renderProduction(<OrderScreen />, { productionGateway: planned(), permissions: READ })
    await screen.findByRole('heading', { name: /Ordem 7/ })
    expect(screen.queryByRole('button', { name: 'Liberar' })).toBeNull()
    cleanup()
    await renderProduction(<OrderScreen />, { productionGateway: planned(), permissions: MANAGE })
    expect(await screen.findByRole('button', { name: 'Liberar' })).toBeTruthy()
  })

  it('pede confirmação e só então envia, recarregando ordem e disponibilidade', async () => {
    const productionGateway = planned({
      releaseOrder: okResult(plannedOrder({ status: 'released' })),
    })
    const { user } = await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Liberar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Liberar ordem?' })
    expect(productionGateway.calls.releaseOrder).toHaveLength(0)
    await user.click(within(dialog).getByRole('button', { name: 'Voltar' }))
    expect(productionGateway.calls.releaseOrder).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Liberar' }))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Confirmar liberação',
      }),
    )
    await waitFor(() => expect(productionGateway.calls.releaseOrder).toEqual([[ORDER_ID]]))
    await waitFor(() => expect(productionGateway.calls.getAvailability.length).toBeGreaterThan(1))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it.each([
    ['insufficient_availability', /Material insuficiente/],
    ['no_standard_cost', /custo padrão vigente/],
    ['inactive_reference', /inativo/],
    ['invalid_transition', /mudou de estado/],
    ['stale_revision', /alterada por outra pessoa/],
  ] as const)('recusa %s mostra a mensagem em português', async (code, message) => {
    const productionGateway = planned({ releaseOrder: failResult('conflict', code) })
    const { user } = await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Liberar' }))
    await user.click(await screen.findByRole('button', { name: 'Confirmar liberação' }))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toMatch(message)
    expect(productionGateway.calls.releaseOrder).toHaveLength(1)
  })

  it('insufficient_availability recarrega a disponibilidade', async () => {
    const productionGateway = planned({
      releaseOrder: failResult('conflict', 'insufficient_availability'),
    })
    const { user } = await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Liberar' }))
    await user.click(await screen.findByRole('button', { name: 'Confirmar liberação' }))
    await waitFor(() => expect(productionGateway.calls.getAvailability.length).toBeGreaterThan(1))
  })
})

describe('OrderScreen — cancelar ordem', () => {
  it.each([
    ['rascunho', () => order()],
    ['planejada', () => plannedOrder()],
    ['liberada', () => plannedOrder({ status: 'released' })],
  ])('aparece na ordem %s', async (_name, build) => {
    await renderProduction(<OrderScreen />, {
      productionGateway: planned({ getOrder: okResult(build()) }),
      permissions: MANAGE,
    })
    expect(await screen.findByRole('button', { name: 'Cancelar ordem' })).toBeTruthy()
  })

  it.each([
    ['em produção', () => inProgressOrder()],
    ['pausada', () => inProgressOrder({ status: 'paused' })],
    ['concluída', () => inProgressOrder({ status: 'completed' })],
    ['encerrada', () => inProgressOrder({ status: 'closed' })],
  ])('não aparece na ordem %s', async (_name, build) => {
    await renderProduction(<OrderScreen />, {
      productionGateway: planned({ getOrder: okResult(build()) }),
      permissions: MANAGE,
    })
    await screen.findByRole('heading', { name: /Ordem 7/ })
    expect(screen.queryByRole('button', { name: 'Cancelar ordem' })).toBeNull()
  })

  it('exige o motivo e envia aparado', async () => {
    const productionGateway = planned()
    const { user } = await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Cancelar ordem' }))
    const dialog = await screen.findByRole('dialog', { name: 'Cancelar ordem' })
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar cancelamento' }))
    expect(within(dialog).getByText('Informe o motivo.')).toBeTruthy()
    expect(productionGateway.calls.cancelOrder).toHaveLength(0)
    await user.type(within(dialog).getByLabelText('Motivo'), '  Pedido cancelado ')
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar cancelamento' }))
    await waitFor(() =>
      expect(productionGateway.calls.cancelOrder).toEqual([[ORDER_ID, 'Pedido cancelado']]),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('invalid_transition mantém o diálogo com a mensagem e oferece recarregar', async () => {
    const productionGateway = planned({ cancelOrder: failResult('conflict', 'invalid_transition') })
    const { user } = await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Cancelar ordem' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Motivo'), 'Erro')
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar cancelamento' }))
    expect((await within(dialog).findByRole('alert')).textContent).toMatch(/mudou de estado/)
    expect(within(dialog).getByRole('button', { name: 'Recarregar ordem' })).toBeTruthy()
    expect((within(dialog).getByLabelText('Motivo') as HTMLTextAreaElement).value).toBe('Erro')
  })
})
