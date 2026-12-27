// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { failResult, okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { renderProducts } from '../../catalog/ui/testing/renderProducts'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeStockGateway,
  stockSetResult,
  type FakeStockResponses,
} from '../application/testing/fakeStockGateway'
import type { StockSetResult } from '../domain/stock'
import { StockQuantityDialog } from './StockQuantityDialog'
import { SKU, stockVariant, VARIANT_ID } from './testing/renderStockScreen'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  usePathname: () => '/produtos/p1',
}))

afterEach(cleanup)

const ADJUST = ['catalog.products.read', 'inventory.stock.read', 'inventory.stock.adjust']

async function setup({
  permissions = ADJUST,
  balance = 10,
  responses = {},
}: {
  permissions?: string[]
  balance?: number
  responses?: Partial<FakeStockResponses>
} = {}) {
  const stockGateway = createFakeStockGateway(responses)
  const handlers = {
    onClose: vi.fn(),
    onSaved: vi.fn(),
    onUncertain: vi.fn(),
    onUnavailable: vi.fn(),
  }
  const rendered = await renderProducts(
    <StockQuantityDialog variant={stockVariant()} balance={balance} {...handlers} />,
    { stockGateway, permissions },
  )
  return { ...rendered, ...handlers }
}

type Setup = Awaited<ReturnType<typeof setup>>

const quantity = () => screen.getByRole('textbox', { name: 'Quantidade' }) as HTMLInputElement
const note = () =>
  screen.getByRole('textbox', { name: 'Observação (opcional)' }) as HTMLTextAreaElement
const submit = () => screen.getByRole('button', { name: 'Salvar' }) as HTMLButtonElement

async function typeQuantity(user: Setup['user'], text: string) {
  await user.clear(quantity())
  if (text) await user.type(quantity(), text)
}

describe('StockQuantityDialog — abertura', () => {
  it('mostra título, descrição, a quantidade atual no campo e a dica', async () => {
    await setup({ balance: 12 })
    expect(screen.getByRole('dialog', { name: 'Definir quantidade' })).toBeTruthy()
    expect(screen.getByText(`${SKU} · Saldo atual: 12 un.`)).toBeTruthy()
    expect(quantity().value).toBe('12')
    expect(document.activeElement).toBe(quantity())
    expect(
      screen.getByText(
        'Unidades inteiras, a partir de zero. A diferença fica registrada no histórico como contagem de inventário.',
      ),
    ).toBeTruthy()
    expect(screen.getByText('0/500')).toBeTruthy()
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.queryByRole('combobox', { name: 'Motivo' })).toBeNull()
    expect(screen.queryByRole('textbox', { name: /Custo/ })).toBeNull()
  })

  it('mostra a diferença prevista em relação ao saldo atual', async () => {
    const { user } = await setup({ balance: 10 })
    await typeQuantity(user, '25')
    expect(screen.getByText('Diferença: +15')).toBeTruthy()
    await typeQuantity(user, '4')
    expect(screen.getByText('Diferença: −6')).toBeTruthy()
    await typeQuantity(user, '10')
    expect(screen.getByText('Sem diferença em relação ao saldo atual.')).toBeTruthy()
  })
})

describe('StockQuantityDialog — validação local', () => {
  it.each([
    ['', 'Informe a quantidade.'],
    ['1,5', 'Use apenas números inteiros.'],
    ['-1', 'A quantidade não pode ser negativa.'],
    ['1000000000', 'Quantidade acima do permitido (até 9 dígitos).'],
  ])('quantidade "%s" → "%s", sem enviar', async (text, message) => {
    const { user, stockGateway } = await setup()
    await typeQuantity(user, text)
    await user.click(submit())
    expect(await screen.findByText(message)).toBeTruthy()
    expect(quantity().getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(quantity())
    expect(stockGateway.calls.setStock).toHaveLength(0)
  })

  it('observação com mais de 500 caracteres é recusada', async () => {
    const { user, stockGateway } = await setup()
    await user.click(note())
    await user.paste('x'.repeat(501))
    await user.click(submit())
    expect(await screen.findByText('Use no máximo 500 caracteres.')).toBeTruthy()
    expect(document.activeElement).toBe(note())
    expect(stockGateway.calls.setStock).toHaveLength(0)
  })

  it('editar o campo limpa o erro dele', async () => {
    const { user } = await setup()
    await typeQuantity(user, '')
    await user.click(submit())
    await screen.findByText('Informe a quantidade.')
    await user.type(quantity(), '1')
    expect(screen.queryByText('Informe a quantidade.')).toBeNull()
  })
})

describe('StockQuantityDialog — envio', () => {
  it('envia a quantidade e a observação normalizadas com a chave e devolve o resultado', async () => {
    const outcome = stockSetResult(VARIANT_ID, { quantity: 25, note: 'Contagem' })
    const { user, stockGateway, onSaved } = await setup({
      responses: { setStock: okResult(outcome) },
    })
    await typeQuantity(user, '25')
    await user.type(note(), ' Contagem ')
    await user.click(submit())
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(outcome))
    expect(stockGateway.calls.setStock).toEqual([
      {
        variantId: VARIANT_ID,
        idempotencyKey: 'key-1',
        request: { quantity: 25, note: 'Contagem' },
      },
    ])
  })

  it('a mesma quantidade também é enviada (o servidor decide e responde sem movimento)', async () => {
    const { user, stockGateway, onSaved } = await setup({ balance: 10 })
    await user.click(submit())
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(stockGateway.calls.setStock[0].request).toEqual({ quantity: 10, note: null })
  })

  it('um envio por confirmação enquanto aguarda a resposta', async () => {
    const pending = deferred<Result<StockSetResult>>()
    const { user, stockGateway } = await setup({
      responses: { setStock: () => pending.promise },
    })
    await typeQuantity(user, '3')
    await user.click(submit())
    await waitFor(() => expect(submit().disabled).toBe(true))
    await user.click(submit())
    expect(stockGateway.calls.setStock).toHaveLength(1)
    await act(async () =>
      pending.resolve(okResult(stockSetResult(VARIANT_ID, { quantity: 3, note: null }))),
    )
  })

  it('o saldo da página é atualizado com a quantidade do servidor', async () => {
    const { user, store } = await setup({
      responses: {
        setStock: okResult(stockSetResult(VARIANT_ID, { quantity: 30, note: null })),
      },
    })
    await typeQuantity(user, '30')
    await user.click(submit())
    await waitFor(() =>
      expect(store.getState().stock.balances[VARIANT_ID]).toMatchObject({
        status: 'ready',
        quantity: 30,
      }),
    )
  })

  it('sem inventory.stock.adjust o envio fica desabilitado', async () => {
    await setup({ permissions: ['catalog.products.read', 'inventory.stock.read'] })
    expect(submit().disabled).toBe(true)
  })
})

describe('StockQuantityDialog — erros do servidor', () => {
  it.each([
    [
      'conflict',
      'Este envio conflita com um anterior. Feche o diálogo, confira o histórico e defina a quantidade de novo.',
    ],
    [
      'validation',
      'O servidor recusou a quantidade. Use um número inteiro igual ou maior que zero.',
    ],
    ['forbidden', 'Você não tem permissão para esta ação.'],
    ['unavailable', 'Serviço temporariamente indisponível. Tente novamente em instantes.'],
    ['unauthorized', 'Não foi possível confirmar sua sessão. Envie novamente.'],
  ] as const)('%s mostra alerta e mantém os dados', async (kind, text) => {
    const { user, onClose, onSaved, onUncertain } = await setup({
      responses: { setStock: failResult(kind) },
    })
    await typeQuantity(user, '3')
    await user.type(note(), 'conferi')
    await user.click(submit())
    const alert = await screen.findByText(text)
    expect(alert.getAttribute('role')).toBe('alert')
    expect(quantity().value).toBe('3')
    expect(note().value).toBe('conferi')
    expect(onClose).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    expect(onUncertain).not.toHaveBeenCalled()
  })

  it('404 delega à página, sem mensagem local', async () => {
    const { user, onUnavailable } = await setup({
      responses: { setStock: failResult('not_found') },
    })
    await typeQuantity(user, '5')
    await user.click(submit())
    await waitFor(() =>
      expect(onUnavailable).toHaveBeenCalledWith('Esta variante não está mais disponível.'),
    )
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it.each(['network', 'unexpected'] as const)(
    '%s avisa resultado incerto e reutiliza a chave na nova tentativa com os mesmos dados',
    async (kind) => {
      const { user, stockGateway, onUncertain } = await setup({
        responses: { setStock: failResult(kind) },
      })
      await typeQuantity(user, '5')
      await user.click(submit())
      expect(
        await screen.findByText(
          'Não foi possível confirmar se o estoque foi atualizado. Tentar de novo usa a mesma chave e não altera o estoque duas vezes.',
        ),
      ).toBeTruthy()
      await waitFor(() => expect(onUncertain).toHaveBeenCalledTimes(1))
      await user.click(submit())
      await waitFor(() => expect(stockGateway.calls.setStock).toHaveLength(2))
      expect(stockGateway.calls.setStock.map((call) => call.idempotencyKey)).toEqual([
        'key-1',
        'key-1',
      ])
    },
  )

  it('com a quantidade editada depois da falha, o envio usa chave nova', async () => {
    const { user, stockGateway } = await setup({ responses: { setStock: failResult('network') } })
    await typeQuantity(user, '5')
    await user.click(submit())
    await screen.findByRole('alert')
    await typeQuantity(user, '6')
    await user.click(submit())
    await waitFor(() => expect(stockGateway.calls.setStock).toHaveLength(2))
    expect(stockGateway.calls.setStock.map((call) => call.idempotencyKey)).toEqual([
      'key-1',
      'key-2',
    ])
    expect(stockGateway.calls.setStock[1].request.quantity).toBe(6)
  })

  it('espaços extras não geram chave nova (pedido normalizado igual)', async () => {
    const { user, stockGateway } = await setup({ responses: { setStock: failResult('network') } })
    await typeQuantity(user, '5')
    await user.click(submit())
    await screen.findByRole('alert')
    await typeQuantity(user, ' 5 ')
    await user.click(submit())
    await waitFor(() => expect(stockGateway.calls.setStock).toHaveLength(2))
    expect(stockGateway.calls.setStock.map((call) => call.idempotencyKey)).toEqual([
      'key-1',
      'key-1',
    ])
  })
})

describe('StockQuantityDialog — alterações não salvas', () => {
  it('com a quantidade alterada, fechar pede confirmação de descarte', async () => {
    const { user, onClose } = await setup()
    await typeQuantity(user, '5')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('sem alteração, Cancelar fecha direto', async () => {
    const { user, onClose } = await setup()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  })
})
