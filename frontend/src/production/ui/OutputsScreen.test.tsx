// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import {
  createFakeProductionGateway,
  failResult,
  okResult,
} from '../application/testing/fakeProductionGateway'
import {
  inProgressOrder,
  output,
  ORDER_ID,
  VARIANT_ID as ORDER_VARIANT_ID,
} from '../application/testing/productionFixtures'
import { OutputsScreen } from './OutputsScreen'
import {
  MANAGE,
  PRODUCT_ID,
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

const gateway = (overrides = {}, order = inProgressOrder({ quantity: 10, goodQuantity: 4 })) =>
  createFakeProductionGateway({
    getOrder: okResult(order),
    listOutputs: okResult({ items: [output({ quantity: 4 })], total: 1 }),
    ...overrides,
  })

describe('OutputsScreen — resumo e lista', () => {
  it('mostra "Peças boas {g} de {q}" e as entregas com o total da resposta', async () => {
    await renderProduction(<OutputsScreen />, { productionGateway: gateway(), permissions: READ })
    expect(await screen.findByText('Peças boas 4 de 10')).toBeTruthy()
    const table = await screen.findByRole('table', { name: 'Entregas' })
    expect(within(table).getByText(formatOccurredAt('2026-12-22T09:00:00Z'))).toBeTruthy()
    expect(within(table).getByText('Ativa')).toBeTruthy()
    expect(screen.getByText('1 entrega registrada.')).toBeTruthy()
  })

  it('entrega estornada mostra a situação e não oferece estorno', async () => {
    await renderProduction(<OutputsScreen />, {
      productionGateway: gateway({
        listOutputs: okResult({
          items: [output({ reversal: { at: '2026-12-23T10:00:00Z', reason: 'Erro de contagem' } })],
          total: 1,
        }),
      }),
      permissions: MANAGE,
    })
    expect(
      await screen.findByText(
        `Estornada em ${formatOccurredAt('2026-12-23T10:00:00Z')}: Erro de contagem`,
      ),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Estornar/ })).toBeNull()
  })

  it('vazio e falha', async () => {
    await renderProduction(<OutputsScreen />, {
      productionGateway: gateway({ listOutputs: okResult({ items: [], total: 0 }) }),
      permissions: READ,
    })
    expect(await screen.findByText('Nenhuma entrega registrada.')).toBeTruthy()
    cleanup()
    await renderProduction(<OutputsScreen />, {
      productionGateway: gateway({ listOutputs: failResult('unavailable') }),
      permissions: READ,
    })
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy()
  })

  it('sem production.manage não há ações; encerrada não tem nenhuma', async () => {
    await renderProduction(<OutputsScreen />, { productionGateway: gateway(), permissions: READ })
    await screen.findByText('Peças boas 4 de 10')
    expect(screen.queryByRole('button')).toBeNull()
    cleanup()
    await renderProduction(<OutputsScreen />, {
      productionGateway: gateway({}, inProgressOrder({ status: 'closed', goodQuantity: 10 })),
      permissions: MANAGE,
    })
    await screen.findByText('Peças boas 10 de 10')
    expect(
      screen.queryByRole('button', { name: /Registrar|Concluir|Encerrar|Estornar/ }),
    ).toBeNull()
  })

  it('"Ver estoque da variante" só com produto e variante conhecidos', async () => {
    await renderProduction(<OutputsScreen />, { productionGateway: gateway(), permissions: READ })
    await screen.findByText('Peças boas 4 de 10')
    expect(screen.queryByRole('link', { name: 'Ver estoque da variante' })).toBeNull()
    cleanup()
    navigation.params = new URLSearchParams(`produto=${PRODUCT_ID}&variante=${ORDER_VARIANT_ID}`)
    await renderProduction(<OutputsScreen />, { productionGateway: gateway(), permissions: READ })
    const link = await screen.findByRole('link', { name: 'Ver estoque da variante' })
    expect(link.getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}/variantes/${ORDER_VARIANT_ID}/estoque`,
    )
  })
})

describe('OutputsScreen — registrar entrega', () => {
  async function open(productionGateway = gateway()) {
    const rendered = await renderProduction(<OutputsScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await rendered.user.click(await screen.findByRole('button', { name: 'Registrar entrega' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Registrar entrega' }))
    return { ...rendered, productionGateway, dialog }
  }

  it('envia a quantidade com a chave da intenção e recarrega', async () => {
    const { user, dialog, productionGateway } = await open()
    await user.type(dialog.getByLabelText('Quantidade'), '3')
    await user.click(dialog.getByRole('button', { name: 'Registrar' }))
    await waitFor(() =>
      expect(productionGateway.calls.createOutput).toEqual([[ORDER_ID, 'chave-1', 3]]),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(productionGateway.calls.listOutputs.length).toBeGreaterThan(1)
  })

  it.each([['0'], ['1,5'], ['1000001'], ['']])('recusa a quantidade %j', async (text) => {
    const { user, dialog, productionGateway } = await open()
    if (text) await user.type(dialog.getByLabelText('Quantidade'), text)
    await user.click(dialog.getByRole('button', { name: 'Registrar' }))
    expect(dialog.getByLabelText('Quantidade').getAttribute('aria-invalid')).toBe('true')
    expect(productionGateway.calls.createOutput).toHaveLength(0)
  })

  it.each([
    ['output_exceeds_planned', /ultrapassa a quantidade planejada/],
    ['order_not_in_progress', /não está em produção/],
  ] as const)('%s mostra a mensagem', async (code, message) => {
    const { user, dialog } = await open(gateway({ createOutput: failResult('conflict', code) }))
    await user.type(dialog.getByLabelText('Quantidade'), '99')
    await user.click(dialog.getByRole('button', { name: 'Registrar' }))
    expect((await dialog.findByRole('alert')).textContent).toMatch(message)
  })

  it('operations_not_completed na entrega explica que a entrega do total conclui a ordem (PB-004 da etapa 15)', async () => {
    const { user, dialog } = await open(
      gateway({ createOutput: failResult('conflict', 'operations_not_completed') }),
    )
    await user.type(dialog.getByLabelText('Quantidade'), '3')
    await user.click(dialog.getByRole('button', { name: 'Registrar' }))
    const alert = (await dialog.findByRole('alert')).textContent
    expect(alert).toMatch(/entrega do total conclui a ordem/)
    expect(alert).toMatch(/aba Resumo/)
  })

  it('falha de rede: tentar de novo reutiliza a chave', async () => {
    const productionGateway = gateway({ createOutput: failResult('network') })
    const { user, dialog } = await open(productionGateway)
    await user.type(dialog.getByLabelText('Quantidade'), '2')
    await user.click(dialog.getByRole('button', { name: 'Registrar' }))
    await dialog.findByRole('alert')
    productionGateway.respond('createOutput', okResult(output()))
    await user.click(dialog.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(productionGateway.calls.createOutput).toHaveLength(2))
    expect(productionGateway.calls.createOutput[0][1]).toBe(
      productionGateway.calls.createOutput[1][1],
    )
  })
})

describe('OutputsScreen — estorno', () => {
  it('estorna com motivo e chave; insufficient_stock mostra a mensagem', async () => {
    const productionGateway = gateway({
      reverseOutput: failResult('conflict', 'insufficient_stock'),
    })
    const { user } = await renderProduction(<OutputsScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: /Estornar entrega/ }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Estornar entrega' }))
    await user.type(dialog.getByLabelText('Motivo'), 'Contagem errada')
    await user.click(dialog.getByRole('button', { name: 'Confirmar estorno' }))
    expect((await dialog.findByRole('alert')).textContent).toMatch(/Saldo da variante insuficiente/)
    expect(productionGateway.calls.reverseOutput).toEqual([
      [ORDER_ID, expect.any(String), 'chave-1', 'Contagem errada'],
    ])
  })
})

describe('OutputsScreen — concluir e encerrar', () => {
  it('concluir com peças faltando exige o motivo', async () => {
    const productionGateway = gateway()
    const { user } = await renderProduction(<OutputsScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Concluir ordem' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Concluir ordem' }))
    await user.click(dialog.getByRole('button', { name: 'Confirmar conclusão' }))
    expect(dialog.getByText('Informe o motivo da conclusão com peças faltando.')).toBeTruthy()
    expect(productionGateway.calls.completeOrder).toHaveLength(0)
    await user.type(dialog.getByLabelText('Motivo'), ' Tecido acabou ')
    await user.click(dialog.getByRole('button', { name: 'Confirmar conclusão' }))
    await waitFor(() =>
      expect(productionGateway.calls.completeOrder).toEqual([[ORDER_ID, 'Tecido acabou']]),
    )
  })

  it('concluir com todas as peças não exige motivo', async () => {
    const productionGateway = gateway({}, inProgressOrder({ quantity: 10, goodQuantity: 10 }))
    const { user } = await renderProduction(<OutputsScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Concluir ordem' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Concluir ordem' }))
    await user.click(dialog.getByRole('button', { name: 'Confirmar conclusão' }))
    await waitFor(() =>
      expect(productionGateway.calls.completeOrder).toEqual([[ORDER_ID, undefined]]),
    )
  })

  it('operations_not_completed mostra a mensagem e recarrega a ordem', async () => {
    const productionGateway = gateway(
      {
        completeOrder: failResult('conflict', 'operations_not_completed'),
      },
      inProgressOrder({ quantity: 10, goodQuantity: 10 }),
    )
    const { user } = await renderProduction(<OutputsScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Concluir ordem' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Concluir ordem' }))
    await user.click(dialog.getByRole('button', { name: 'Confirmar conclusão' }))
    expect((await dialog.findByRole('alert')).textContent).toMatch(/Conclua todas as operações/)
    expect(productionGateway.calls.getOrder.length).toBeGreaterThan(1)
  })

  it('encerrar pede confirmação com a nota opcional e avisa sobre as reservas', async () => {
    const productionGateway = gateway({}, inProgressOrder({ status: 'completed' }))
    const { user } = await renderProduction(<OutputsScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Encerrar ordem' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Encerrar ordem' }))
    expect(dialog.getByText(/As reservas restantes serão liberadas\./)).toBeTruthy()
    await user.type(dialog.getByLabelText('Nota (opcional)'), ' Conferida ')
    await user.click(dialog.getByRole('button', { name: 'Confirmar encerramento' }))
    await waitFor(() =>
      expect(productionGateway.calls.closeOrder).toEqual([[ORDER_ID, 'Conferida']]),
    )
  })

  it('encerrar sem nota omite o corpo', async () => {
    const productionGateway = gateway({}, inProgressOrder({ status: 'completed' }))
    const { user } = await renderProduction(<OutputsScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Encerrar ordem' }))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Confirmar encerramento',
      }),
    )
    await waitFor(() => expect(productionGateway.calls.closeOrder).toEqual([[ORDER_ID, undefined]]))
  })
})
