// @vitest-environment jsdom
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { failResult, okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { renderProducts } from '../../catalog/ui/testing/renderProducts'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeStockGateway,
  stockMovement,
  type FakeStockResponses,
} from '../application/testing/fakeStockGateway'
import { MovementFormDialog } from './MovementFormDialog'
import { SKU, stockVariant, VARIANT_ID } from './testing/renderStockScreen'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  usePathname: () => '/produtos/p1',
}))

afterEach(cleanup)

const ADJUST = ['catalog.products.read', 'inventory.stock.read', 'inventory.stock.adjust']
const WITH_COSTS = [...ADJUST, 'inventory.costs.read']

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
    onRecorded: vi.fn(),
    onUncertain: vi.fn(),
    onUnavailable: vi.fn(),
  }
  const rendered = await renderProducts(
    <MovementFormDialog variant={stockVariant()} balance={balance} {...handlers} />,
    { stockGateway, permissions },
  )
  return { ...rendered, ...handlers }
}

type Setup = Awaited<ReturnType<typeof setup>>

const quantity = () => screen.getByRole('textbox', { name: 'Quantidade' }) as HTMLInputElement
const reason = () => screen.getByRole('combobox', { name: 'Motivo' }) as HTMLSelectElement
const note = () => screen.getByRole('textbox', { name: /^Observação/ }) as HTMLTextAreaElement
const unitCost = () =>
  screen.queryByRole('textbox', { name: /^Custo unitário/ }) as HTMLInputElement | null
const submit = () => screen.getByRole('button', { name: 'Registrar' }) as HTMLButtonElement

async function fill(
  user: Setup['user'],
  {
    type,
    qty,
    why,
    obs,
    cost,
  }: { type?: string; qty?: string; why?: string; obs?: string; cost?: string },
) {
  if (type) await user.click(screen.getByRole('radio', { name: type }))
  if (qty !== undefined) {
    await user.clear(quantity())
    if (qty) await user.type(quantity(), qty)
  }
  if (why) await user.selectOptions(reason(), why)
  if (obs) await user.type(note(), obs)
  if (cost !== undefined) {
    await user.clear(unitCost()!)
    if (cost) await user.type(unitCost()!, cost)
  }
}

describe('MovementFormDialog — abertura', () => {
  it('mostra título, descrição, tipo padrão, motivos manuais e dicas', async () => {
    await setup({ balance: 12 })
    expect(screen.getByRole('dialog', { name: 'Registrar movimento' })).toBeTruthy()
    expect(screen.getByText(`${SKU} · Saldo atual: 12 un.`)).toBeTruthy()
    const group = screen.getByRole('group', { name: 'Tipo' })
    expect(
      within(group)
        .getAllByRole('radio')
        .map((radio) => (radio as HTMLInputElement).labels?.[0].textContent),
    ).toEqual(['Entrada', 'Saída', 'Ajuste'])
    expect((screen.getByRole('radio', { name: 'Entrada' }) as HTMLInputElement).checked).toBe(true)
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Entrada' }))
    expect(quantity().getAttribute('inputmode')).toBe('numeric')
    expect(quantity().getAttribute('autocomplete')).toBe('off')
    expect(screen.getByText('Unidades inteiras, maior que zero.')).toBeTruthy()
    expect(Array.from(reason().options).map((option) => option.text)).toEqual([
      'Selecione…',
      'Estoque inicial',
      'Contagem de inventário',
      'Avaria',
      'Perda',
      'Uso interno',
      'Devolução',
      'Outro',
    ])
    expect(note().getAttribute('maxlength')).toBeNull()
    expect(screen.getByText('0/500')).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Observação (opcional)' })).toBeTruthy()
  })

  it('ajuste: dica de sinal, saldo previsto e aviso de negativo sem bloquear', async () => {
    const { user, stockGateway } = await setup({ balance: 10 })
    await fill(user, { type: 'Ajuste' })
    expect(screen.getByText('Diferença com sinal. Ex.: -2 ou +5.')).toBeTruthy()
    await user.type(quantity(), '-3')
    expect(screen.getByText('Saldo previsto: 7 un.')).toBeTruthy()
    await user.clear(quantity())
    await user.type(quantity(), '-12')
    expect(screen.getByText('Saldo previsto: -2 un.')).toBeTruthy()
    expect(screen.getByText('O saldo ficaria negativo.')).toBeTruthy()
    await fill(user, { why: 'inventory_count' })
    await user.click(submit())
    await waitFor(() => expect(stockGateway.calls.record).toHaveLength(1))
  })

  it('observação obrigatória e contador conforme o motivo e o texto', async () => {
    const { user } = await setup()
    await fill(user, { why: 'other', obs: 'abc' })
    expect(
      screen.getByRole('textbox', { name: 'Observação (obrigatória para Outro)' }),
    ).toBeTruthy()
    expect(screen.getByText('3/500')).toBeTruthy()
  })
})

describe('MovementFormDialog — custo unitário', () => {
  it('sem inventory.costs.read o campo não existe', async () => {
    await setup({ permissions: ADJUST })
    expect(unitCost()).toBeNull()
  })

  it('com a permissão aparece em entrada, some em saída e em ajuste negativo', async () => {
    const { user } = await setup({ permissions: WITH_COSTS })
    expect(unitCost()).toBeTruthy()
    expect(screen.getByText('Opcional. Até seis casas decimais. Ex.: 12,345678')).toBeTruthy()
    await fill(user, { type: 'Saída' })
    expect(unitCost()).toBeNull()
    await fill(user, { type: 'Ajuste' })
    expect(unitCost()).toBeNull()
    await user.type(quantity(), '+4')
    expect(unitCost()).toBeTruthy()
    await user.clear(quantity())
    await user.type(quantity(), '-4')
    expect(unitCost()).toBeNull()
  })

  it('envia o texto exato e omite quando vazio', async () => {
    const { user, stockGateway } = await setup({ permissions: WITH_COSTS })
    await fill(user, { qty: '5', why: 'opening_stock', cost: '12,345678' })
    await user.click(submit())
    await waitFor(() => expect(stockGateway.calls.record).toHaveLength(1))
    expect(stockGateway.calls.record[0].request.unitCost).toBe('12.345678')
    cleanup()
    const second = await setup({ permissions: WITH_COSTS })
    await fill(second.user, { qty: '5', why: 'opening_stock' })
    await second.user.click(submit())
    await waitFor(() => expect(second.stockGateway.calls.record).toHaveLength(1))
    expect(second.stockGateway.calls.record[0].request.unitCost).toBeNull()
  })

  it('"1.234" é recusado com a dica da vírgula', async () => {
    const { user, stockGateway } = await setup({ permissions: WITH_COSTS })
    await fill(user, { qty: '5', why: 'opening_stock', cost: '1.234' })
    await user.click(submit())
    const error = screen.getByText('Use vírgula para separar as casas decimais.')
    expect(unitCost()!.getAttribute('aria-invalid')).toBe('true')
    expect(unitCost()!.getAttribute('aria-describedby')).toContain(error.id)
    expect(stockGateway.calls.record).toHaveLength(0)
  })
})

describe('MovementFormDialog — validação local', () => {
  it('campos vazios bloqueiam o envio com mensagens nos campos', async () => {
    const { user, stockGateway } = await setup()
    await user.click(submit())
    const error = screen.getByText('Informe a quantidade.')
    expect(quantity().getAttribute('aria-invalid')).toBe('true')
    expect(quantity().getAttribute('aria-describedby')).toContain(error.id)
    expect(screen.getByText('Selecione o motivo.')).toBeTruthy()
    expect(reason().getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(quantity())
    expect(stockGateway.calls.record).toHaveLength(0)
  })

  it.each([
    ['Entrada', '-1', 'Informe um número maior que zero. Para reduzir, use Saída ou Ajuste.'],
    ['Saída', '0', 'A quantidade não pode ser zero.'],
    ['Entrada', '1,5', 'Use apenas números inteiros.'],
    ['Ajuste', '0', 'A quantidade não pode ser zero.'],
    ['Entrada', '1234567890', 'Quantidade acima do permitido (até 9 dígitos).'],
  ])('%s com %j mostra a mensagem', async (type, qty, message) => {
    const { user, stockGateway } = await setup()
    await fill(user, { type, qty, why: 'damage' })
    await user.click(submit())
    expect(screen.getByText(message)).toBeTruthy()
    expect(stockGateway.calls.record).toHaveLength(0)
  })

  it('"Outro" exige observação; mais de 500 caracteres é recusado', async () => {
    const { user, stockGateway } = await setup()
    await fill(user, { qty: '2', why: 'other' })
    await user.click(submit())
    expect(screen.getByText('Descreva o motivo na observação.')).toBeTruthy()
    await user.type(note(), 'x'.repeat(501))
    await user.click(submit())
    expect(screen.getByText('Use no máximo 500 caracteres.')).toBeTruthy()
    expect(screen.getByText('501/500')).toBeTruthy()
    expect(stockGateway.calls.record).toHaveLength(0)
  })
})

describe('MovementFormDialog — envio', () => {
  it.each([
    ['Entrada', '10', 'opening_stock', { movement: 'inbound', quantity: 10 }],
    ['Saída', '3', 'damage', { movement: 'outbound', quantity: 3 }],
    ['Ajuste', '-2', 'inventory_count', { movement: 'adjustment', quantity: -2 }],
  ])(
    '%s envia o pedido normalizado e a chave, e avisa a página',
    async (type, qty, why, expected) => {
      const { user, stockGateway, onRecorded } = await setup()
      await fill(user, { type, qty, why, obs: '  conferido  ' })
      await user.click(submit())
      await waitFor(() => expect(onRecorded).toHaveBeenCalledTimes(1))
      expect(stockGateway.calls.record).toEqual([
        {
          variantId: VARIANT_ID,
          request: {
            type: expected.movement,
            quantity: expected.quantity,
            reason: why,
            note: 'conferido',
            unitCost: null,
          },
          idempotencyKey: 'key-1',
        },
      ])
    },
  )

  it('duplo clique e Enter durante o envio não duplicam; formulário ocupado', async () => {
    const pending = deferred<Result<ReturnType<typeof stockMovement>>>()
    const { user, stockGateway } = await setup({ responses: { record: () => pending.promise } })
    await fill(user, { qty: '5', why: 'opening_stock' })
    await user.dblClick(submit())
    await user.type(quantity(), '{Enter}')
    expect(submit().disabled).toBe(true)
    expect(quantity().readOnly).toBe(true)
    expect(document.querySelector('form')?.getAttribute('aria-busy')).toBe('true')
    expect(stockGateway.calls.record).toHaveLength(1)
    await act(async () => pending.resolve(okResult(stockMovement())))
  })

  it('o saldo da página é atualizado com o balance_after do servidor', async () => {
    const { user, store } = await setup({
      responses: { record: okResult(stockMovement({ variantId: VARIANT_ID, balanceAfter: 15 })) },
    })
    await fill(user, { qty: '5', why: 'opening_stock' })
    await user.click(submit())
    await waitFor(() =>
      expect(store.getState().stock.balances[VARIANT_ID]).toMatchObject({
        status: 'ready',
        quantity: 15,
      }),
    )
  })
})

describe('MovementFormDialog — erros do servidor', () => {
  it.each([
    [
      'conflict',
      'O movimento foi recusado: o saldo ficaria negativo ou fora do limite. Confira o saldo e o histórico.',
    ],
    ['validation', 'O servidor recusou os dados do movimento. Revise os campos.'],
    ['forbidden', 'Você não tem permissão para esta ação.'],
    ['unavailable', 'Serviço temporariamente indisponível. Tente novamente em instantes.'],
    ['unauthorized', 'Não foi possível confirmar sua sessão. Envie novamente.'],
  ] as const)('%s mostra alerta e mantém os dados', async (kind, text) => {
    const { user, onClose, onRecorded, onUncertain } = await setup({
      responses: { record: failResult(kind) },
    })
    await fill(user, { type: 'Saída', qty: '3', why: 'other', obs: 'motivo' })
    await user.click(submit())
    const alert = await screen.findByText(text)
    expect(alert.getAttribute('role')).toBe('alert')
    expect(quantity().value).toBe('3')
    expect(reason().value).toBe('other')
    expect(note().value).toBe('motivo')
    expect((screen.getByRole('radio', { name: 'Saída' }) as HTMLInputElement).checked).toBe(true)
    expect(onClose).not.toHaveBeenCalled()
    expect(onRecorded).not.toHaveBeenCalled()
    expect(onUncertain).not.toHaveBeenCalled()
  })

  it('404 delega à página, sem mensagem local', async () => {
    const { user, onUnavailable } = await setup({ responses: { record: failResult('not_found') } })
    await fill(user, { qty: '5', why: 'opening_stock' })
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
        responses: { record: failResult(kind) },
      })
      await fill(user, { qty: '5', why: 'opening_stock' })
      await user.click(submit())
      expect(
        await screen.findByText(
          'Não foi possível confirmar se o movimento foi registrado. Tentar de novo usa a mesma chave e não duplica o movimento.',
        ),
      ).toBeTruthy()
      await waitFor(() => expect(onUncertain).toHaveBeenCalledTimes(1))
      expect(stockGateway.calls.record).toHaveLength(1)
      await user.click(submit())
      await waitFor(() => expect(stockGateway.calls.record).toHaveLength(2))
      expect(stockGateway.calls.record.map((call) => call.idempotencyKey)).toEqual([
        'key-1',
        'key-1',
      ])
    },
  )

  it('com um campo editado depois da falha, o envio usa chave nova', async () => {
    const { user, stockGateway } = await setup({ responses: { record: failResult('network') } })
    await fill(user, { qty: '5', why: 'opening_stock' })
    await user.click(submit())
    await screen.findByRole('alert')
    await fill(user, { qty: '6' })
    await user.click(submit())
    await waitFor(() => expect(stockGateway.calls.record).toHaveLength(2))
    expect(stockGateway.calls.record.map((call) => call.idempotencyKey)).toEqual(['key-1', 'key-2'])
    expect(stockGateway.calls.record[1].request.quantity).toBe(6)
  })

  it('espaços extras não geram chave nova (pedido normalizado igual)', async () => {
    const { user, stockGateway } = await setup({ responses: { record: failResult('network') } })
    await fill(user, { qty: '5', why: 'opening_stock' })
    await user.click(submit())
    await screen.findByRole('alert')
    await user.clear(quantity())
    await user.type(quantity(), ' 5 ')
    await user.click(submit())
    await waitFor(() => expect(stockGateway.calls.record).toHaveLength(2))
    expect(stockGateway.calls.record.map((call) => call.idempotencyKey)).toEqual(['key-1', 'key-1'])
  })

  it('o tipo editado também gera chave nova', async () => {
    const { user, stockGateway } = await setup({ responses: { record: failResult('network') } })
    await fill(user, { qty: '5', why: 'opening_stock' })
    await user.click(submit())
    await screen.findByRole('alert')
    await fill(user, { type: 'Saída' })
    await user.click(submit())
    await waitFor(() => expect(stockGateway.calls.record).toHaveLength(2))
    expect(stockGateway.calls.record[1].idempotencyKey).toBe('key-2')
  })
})

describe('MovementFormDialog — alterações não salvas', () => {
  it('com dados digitados, fechar pede confirmação de descarte', async () => {
    const { user, onClose } = await setup()
    await user.type(quantity(), '5')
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
