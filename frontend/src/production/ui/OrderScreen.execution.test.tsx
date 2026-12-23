// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeProductionGateway,
  failResult,
  okResult,
} from '../application/testing/fakeProductionGateway'
import {
  inProgressOrder,
  ORDER_ID,
  plannedOrder,
  OTHER_OPERATION_ID,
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

const running = (overrides = {}) =>
  createFakeProductionGateway({ getOrder: okResult(inProgressOrder()), ...overrides })

describe('OrderScreen — iniciar ordem', () => {
  it('"Iniciar produção" aparece na liberada com production.manage e envia sem chave', async () => {
    const productionGateway = createFakeProductionGateway({
      getOrder: okResult(plannedOrder({ status: 'released' })),
      startOrder: okResult(inProgressOrder()),
    })
    await renderProduction(<OrderScreen />, { productionGateway, permissions: READ })
    await screen.findByRole('heading', { name: /Ordem 7/ })
    expect(screen.queryByRole('button', { name: 'Iniciar produção' })).toBeNull()
    cleanup()
    const { user } = await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Iniciar produção' }))
    await waitFor(() => expect(productionGateway.calls.startOrder).toEqual([[ORDER_ID]]))
    await waitFor(() => expect(productionGateway.calls.getOrder.length).toBeGreaterThan(1))
  })

  it('invalid_transition mostra a mensagem e recarrega a ordem', async () => {
    const productionGateway = createFakeProductionGateway({
      getOrder: okResult(plannedOrder({ status: 'released' })),
      startOrder: failResult('conflict', 'invalid_transition'),
    })
    const { user } = await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Iniciar produção' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/mudou de estado/)
    await waitFor(() => expect(productionGateway.calls.getOrder.length).toBeGreaterThan(1))
    expect(screen.getByRole('button', { name: 'Recarregar ordem' })).toBeTruthy()
  })
})

describe('OrderScreen — pausar e retomar', () => {
  it('"Pausar" exige o motivo e o envia aparado', async () => {
    const productionGateway = running()
    const { user } = await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Pausar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Pausar ordem' })
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar pausa' }))
    expect(within(dialog).getByText('Informe o motivo.')).toBeTruthy()
    expect(productionGateway.calls.pauseOrder).toHaveLength(0)
    await user.type(within(dialog).getByLabelText('Motivo'), ' Falta de energia ')
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar pausa' }))
    await waitFor(() =>
      expect(productionGateway.calls.pauseOrder).toEqual([[ORDER_ID, 'Falta de energia']]),
    )
  })

  it('"Retomar" aparece na ordem pausada e lista a pausa em aberto', async () => {
    const productionGateway = createFakeProductionGateway({
      getOrder: okResult(
        inProgressOrder({
          status: 'paused',
          pauses: [
            {
              pausedAt: '2026-12-21T12:00:00Z',
              reason: 'Almoço',
              resumedAt: '2026-12-21T12:30:00Z',
            },
            { pausedAt: '2026-12-21T15:00:00Z', reason: 'Manutenção', resumedAt: null },
          ],
        }),
      ),
    })
    const { user } = await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    expect(await screen.findByText(/Almoço/)).toBeTruthy()
    expect(screen.getByText(/Manutenção.*ainda pausada/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Pausar' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Retomar' }))
    await waitFor(() => expect(productionGateway.calls.resumeOrder).toEqual([[ORDER_ID]]))
  })

  it('não mostra ações de execução sem production.manage', async () => {
    await renderProduction(<OrderScreen />, { productionGateway: running(), permissions: READ })
    await screen.findByRole('heading', { name: /Ordem 7/ })
    expect(screen.queryByRole('button', { name: 'Pausar' })).toBeNull()
    expect(screen.queryByRole('button', { name: /operação/ })).toBeNull()
  })
})

describe('OrderScreen — concluir e encerrar', () => {
  it('"Concluir ordem" na ordem em produção e "Encerrar ordem" na concluída, só com manage', async () => {
    await renderProduction(<OrderScreen />, { productionGateway: running(), permissions: MANAGE })
    expect(await screen.findByRole('button', { name: 'Concluir ordem' })).toBeTruthy()
    cleanup()
    await renderProduction(<OrderScreen />, {
      productionGateway: running({ getOrder: okResult(inProgressOrder({ status: 'completed' })) }),
      permissions: MANAGE,
    })
    expect(await screen.findByRole('button', { name: 'Encerrar ordem' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Concluir ordem' })).toBeNull()
    cleanup()
    await renderProduction(<OrderScreen />, {
      productionGateway: running({ getOrder: okResult(inProgressOrder({ status: 'completed' })) }),
      permissions: READ,
    })
    await screen.findByRole('heading', { name: /Ordem 7/ })
    expect(screen.queryByRole('button', { name: 'Encerrar ordem' })).toBeNull()
  })
})

describe('OrderScreen — operações', () => {
  it('mostra as ações conforme o estado de cada operação', async () => {
    await renderProduction(<OrderScreen />, { productionGateway: running(), permissions: MANAGE })
    const table = await screen.findByRole('table', { name: 'Operações' })
    const buttons = within(table)
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'))
    expect(buttons).toEqual([
      'Pausar operação Corte',
      'Concluir operação Corte',
      'Iniciar operação Costura',
    ])
  })

  it('nenhuma ação de operação com a ordem pausada', async () => {
    await renderProduction(<OrderScreen />, {
      productionGateway: running({ getOrder: okResult(inProgressOrder({ status: 'paused' })) }),
      permissions: MANAGE,
    })
    const table = await screen.findByRole('table', { name: 'Operações' })
    expect(within(table).queryAllByRole('button')).toHaveLength(0)
  })

  it('envia a ação da operação e recarrega a ordem', async () => {
    const productionGateway = running()
    const { user } = await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Iniciar operação Costura' }))
    await waitFor(() =>
      expect(productionGateway.calls.operationTransition).toEqual([
        [ORDER_ID, OTHER_OPERATION_ID, 'start'],
      ]),
    )
    await waitFor(() => expect(productionGateway.calls.getOrder.length).toBeGreaterThan(1))
  })

  it('concluir uma operação envia "complete"', async () => {
    const productionGateway = running()
    const { user } = await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Concluir operação Corte' }))
    await waitFor(() =>
      expect(productionGateway.calls.operationTransition?.[0]?.[2]).toBe('complete'),
    )
  })

  it.each(['order_not_in_progress', 'invalid_transition'] as const)(
    '%s mostra a mensagem, recarrega e mantém os botões utilizáveis',
    async (code) => {
      const productionGateway = running({
        operationTransition: failResult('conflict', code),
      })
      const { user } = await renderProduction(<OrderScreen />, {
        productionGateway,
        permissions: MANAGE,
      })
      await user.click(await screen.findByRole('button', { name: 'Iniciar operação Costura' }))
      expect((await screen.findByRole('alert')).textContent).toMatch(
        code === 'order_not_in_progress' ? /não está em produção/ : /mudou de estado/,
      )
      await waitFor(() => expect(productionGateway.calls.getOrder.length).toBeGreaterThan(1))
      expect(productionGateway.calls.operationTransition).toHaveLength(1)
      await waitFor(() =>
        expect(
          (screen.getByRole('button', { name: 'Iniciar operação Costura' }) as HTMLButtonElement)
            .disabled,
        ).toBe(false),
      )
    },
  )

  it('duplo clique gera uma só requisição e desabilita os botões durante o envio', async () => {
    let release: (value: unknown) => void = () => {}
    const productionGateway = running({
      operationTransition: () => new Promise((resolve) => (release = resolve)) as never,
    })
    const { user } = await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.dblClick(await screen.findByRole('button', { name: 'Iniciar operação Costura' }))
    expect(productionGateway.calls.operationTransition).toHaveLength(1)
    expect((screen.getByRole('button', { name: 'Pausar' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
    expect(
      (screen.getByRole('button', { name: 'Concluir operação Corte' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)
    release(okResult(undefined))
    await waitFor(() =>
      expect((screen.getByRole('button', { name: 'Pausar' }) as HTMLButtonElement).disabled).toBe(
        false,
      ),
    )
  })
})
