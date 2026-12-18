// @vitest-environment jsdom
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { failResult, okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import { conversion, material } from '../../materials/application/testing/fakeMaterialGateway'
import { renderMaterials } from '../../materials/ui/testing/renderMaterials'
import type { Result } from '../application/ports'
import {
  createFakeMaterialStockGateway,
  materialMovement,
  type FakeMaterialStockResponses,
} from '../application/testing/fakeMaterialStockGateway'
import type { MaterialMovement } from '../domain/materialStock'
import { MaterialMovementDialog } from './MaterialMovementDialog'
import { STOCK_ADJUST, STOCK_COSTS } from './testing/renderMaterialStock'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  usePathname: () => '/materiais/m1/estoque',
}))

afterEach(cleanup)

const CONVERSIONS = [conversion(), conversion({ unitCode: 'cm', factorToBase: '0.010000' })]

async function setup({
  permissions = STOCK_ADJUST,
  balance = '12.5',
  conversions = CONVERSIONS,
  responses = {},
}: {
  permissions?: string[]
  balance?: string
  conversions?: typeof CONVERSIONS
  responses?: Partial<FakeMaterialStockResponses>
} = {}) {
  const materialStockGateway = createFakeMaterialStockGateway(responses)
  let counter = 0
  const handlers = {
    onClose: vi.fn(),
    onRecorded: vi.fn(),
    onUncertain: vi.fn(),
    onUnavailable: vi.fn(),
    onRefused: vi.fn(),
  }
  const item = material()
  const rendered = await renderMaterials(
    <MaterialMovementDialog
      material={item}
      conversions={conversions}
      balance={{ materialId: item.id, quantity: balance, unit: 'm' }}
      {...handlers}
    />,
    { materialStockGateway, permissions, newIdempotencyKey: () => `chave-${(counter += 1)}` },
  )
  return { ...rendered, ...handlers }
}

type Setup = Awaited<ReturnType<typeof setup>>

const quantity = () => screen.getByRole('textbox', { name: 'Quantidade' }) as HTMLInputElement
const unit = () => screen.getByRole('combobox', { name: 'Unidade' }) as HTMLSelectElement
const reason = () => screen.getByRole('combobox', { name: 'Motivo' }) as HTMLSelectElement
const note = () => screen.getByRole('textbox', { name: /^Observação/ }) as HTMLTextAreaElement
const unitCost = () =>
  screen.queryByRole('textbox', { name: /^Custo unitário/ }) as HTMLInputElement | null
const submit = () => screen.getByRole('button', { name: 'Registrar' }) as HTMLButtonElement

async function fill(
  user: Setup['user'],
  {
    type,
    unit: unitCode,
    qty,
    why,
    obs,
    cost,
  }: { type?: string; unit?: string; qty?: string; why?: string; obs?: string; cost?: string },
) {
  if (type) await user.click(screen.getByRole('radio', { name: type }))
  if (unitCode) await user.selectOptions(unit(), unitCode)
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

describe('MaterialMovementDialog — abertura', () => {
  it('mostra título, descrição, tipo padrão, unidades, motivos e dicas', async () => {
    await setup()
    expect(screen.getByRole('dialog', { name: 'Registrar movimento' })).toBeTruthy()
    expect(screen.getByText('Tecido algodão · Saldo atual: 12,5 m')).toBeTruthy()
    const group = screen.getByRole('group', { name: 'Tipo' })
    expect(
      within(group)
        .getAllByRole('radio')
        .map((radio) => (radio as HTMLInputElement).labels?.[0].textContent),
    ).toEqual(['Entrada', 'Saída', 'Ajuste'])
    expect((screen.getByRole('radio', { name: 'Entrada' }) as HTMLInputElement).checked).toBe(true)
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Entrada' }))
    expect(Array.from(unit().options).map((option) => option.text)).toEqual([
      'Metro (m) — unidade-base',
      'Centímetro (cm) — 1 cm = 0,01 m',
    ])
    expect(unit().value).toBe('m')
    expect(quantity().getAttribute('inputmode')).toBe('decimal')
    expect(quantity().getAttribute('autocomplete')).toBe('off')
    expect(screen.getByText('Maior que zero, até seis casas decimais. Ex.: 1,5')).toBeTruthy()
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
    expect(screen.getByText('0/500')).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Observação (opcional)' })).toBeTruthy()
  })

  it('só com a unidade-base, o select mostra a única opção', async () => {
    await setup({ conversions: [conversion()] })
    expect(Array.from(unit().options).map((option) => option.text)).toEqual([
      'Metro (m) — unidade-base',
    ])
  })

  it('ajuste: dica de sinal, saldo previsto na base e aviso de negativo sem bloquear', async () => {
    const { user } = await setup({ balance: '12.5' })
    await fill(user, { type: 'Ajuste' })
    expect(screen.getByText('Diferença com sinal, até seis casas. Ex.: -2,5 ou +3')).toBeTruthy()
    await user.type(quantity(), '-2,5')
    expect(screen.getByText('Saldo previsto: 10 m')).toBeTruthy()
    await user.clear(quantity())
    await user.type(quantity(), '-20')
    expect(screen.getByText(/Saldo previsto: −7,5 m/)).toBeTruthy()
    expect(screen.getByText('O saldo ficaria negativo.')).toBeTruthy()
    expect(submit().disabled).toBe(false)
  })

  it('ajuste em outra unidade não prevê o saldo e avisa que o servidor calcula', async () => {
    const { user } = await setup()
    await fill(user, { type: 'Ajuste', unit: 'cm', qty: '-50' })
    expect(screen.queryByText(/Saldo previsto/)).toBeNull()
    expect(
      screen.getByText('O saldo resultante é calculado pelo servidor na unidade-base.'),
    ).toBeTruthy()
  })

  it('observação obrigatória em "Outro"', async () => {
    const { user } = await setup()
    await fill(user, { why: 'other' })
    expect(
      screen.getByRole('textbox', { name: 'Observação (obrigatória para Outro)' }),
    ).toBeTruthy()
    await user.type(note(), 'abc')
    expect(screen.getByText('3/500')).toBeTruthy()
  })
})

describe('MaterialMovementDialog — custo unitário', () => {
  it('sem permissão de custo o campo não existe', async () => {
    await setup({ permissions: STOCK_ADJUST })
    expect(unitCost()).toBeNull()
  })

  it('com permissão: visível em entrada, com rótulo por unidade escolhida; some em saída', async () => {
    const { user } = await setup({ permissions: STOCK_COSTS })
    expect(unitCost()).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Custo unitário (R$ por m)' })).toBeTruthy()
    expect(screen.getByText('Opcional. Até seis casas decimais. Ex.: 12,345678')).toBeTruthy()
    await fill(user, { unit: 'cm' })
    expect(screen.getByRole('textbox', { name: 'Custo unitário (R$ por cm)' })).toBeTruthy()
    await fill(user, { type: 'Saída' })
    expect(unitCost()).toBeNull()
  })

  it('ajuste: só quando positivo', async () => {
    const { user } = await setup({ permissions: STOCK_COSTS })
    await fill(user, { type: 'Ajuste', qty: '-1' })
    expect(unitCost()).toBeNull()
    await fill(user, { qty: '2' })
    expect(unitCost()).toBeTruthy()
  })

  it('envia o custo como texto exato', async () => {
    const { user, materialStockGateway } = await setup({ permissions: STOCK_COSTS })
    await fill(user, { qty: '2', why: 'opening_stock', cost: '12,345678' })
    await user.click(submit())
    await waitFor(() => expect(materialStockGateway.calls.record).toHaveLength(1))
    expect(materialStockGateway.calls.record[0].request).toMatchObject({
      quantity: '2',
      unitCost: '12.345678',
    })
  })
})

describe('MaterialMovementDialog — validação', () => {
  it.each([
    ['', 'Informe a quantidade.'],
    ['abc', 'Use apenas números. Ex.: 1,5'],
    ['0', 'A quantidade não pode ser zero.'],
    ['1,1234567', 'Use no máximo seis casas decimais.'],
    ['1.234', 'Use vírgula para separar as casas decimais.'],
    ['-1', 'Informe um número maior que zero. Para reduzir, use Saída ou Ajuste.'],
  ])('quantidade "%s" → "%s", sem enviar', async (qty, text) => {
    const { user, materialStockGateway } = await setup()
    await fill(user, { qty, why: 'opening_stock' })
    await user.click(submit())
    expect(await screen.findByText(text)).toBeTruthy()
    expect(quantity().getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(quantity())
    expect(materialStockGateway.calls.record).toHaveLength(0)
  })

  it('motivo, observação e custo inválidos mostram o erro do campo', async () => {
    const { user, materialStockGateway } = await setup({ permissions: STOCK_COSTS })
    await fill(user, { qty: '1' })
    await user.click(submit())
    expect(await screen.findByText('Selecione o motivo.')).toBeTruthy()
    await fill(user, { why: 'other' })
    await user.click(submit())
    expect(await screen.findByText('Descreva o motivo na observação.')).toBeTruthy()
    await fill(user, { obs: 'x', cost: '1,1234567' })
    await user.click(submit())
    expect(await screen.findByText('Use no máximo seis casas decimais.')).toBeTruthy()
    expect(materialStockGateway.calls.record).toHaveLength(0)
  })

  it('editar o campo limpa o erro dele', async () => {
    const { user } = await setup()
    await user.click(submit())
    await screen.findByText('Informe a quantidade.')
    await user.type(quantity(), '1')
    expect(screen.queryByText('Informe a quantidade.')).toBeNull()
  })
})

describe('MaterialMovementDialog — envio', () => {
  it('envia o pedido normalizado com a chave e avisa o sucesso', async () => {
    const { user, materialStockGateway, onRecorded } = await setup({
      responses: { record: okResult(materialMovement({ balanceAfter: '14' })) },
    })
    await fill(user, { unit: 'cm', qty: '150' })
    await fill(user, { why: 'opening_stock', obs: ' Lote 7 ' })
    await user.click(submit())
    await waitFor(() => expect(onRecorded).toHaveBeenCalledTimes(1))
    expect(materialStockGateway.calls.record).toEqual([
      {
        materialId: material().id,
        idempotencyKey: 'chave-1',
        request: {
          type: 'inbound',
          unitCode: 'cm',
          quantity: '150',
          reason: 'opening_stock',
          note: 'Lote 7',
          unitCost: null,
        },
      },
    ])
  })

  it('um envio por confirmação enquanto aguarda a resposta', async () => {
    const pending = deferred<Result<MaterialMovement>>()
    const { user, materialStockGateway } = await setup({
      responses: { record: () => pending.promise },
    })
    await fill(user, { qty: '1', why: 'opening_stock' })
    await user.click(submit())
    await waitFor(() => expect(submit().disabled).toBe(true))
    await user.click(submit())
    expect(materialStockGateway.calls.record).toHaveLength(1)
    await act(async () => pending.resolve(okResult(materialMovement())))
  })

  it.each([
    [
      'conflict',
      'O movimento foi recusado: o saldo ficaria negativo ou a chave já foi usada com outros dados. Confira o saldo e o histórico.',
    ],
    [
      'validation',
      'O servidor recusou os dados do movimento (unidade, quantidade, material inativo ou custo). Revise os campos.',
    ],
    ['forbidden', 'Você não tem permissão para esta ação.'],
    ['unauthorized', 'Não foi possível confirmar sua sessão. Envie novamente.'],
    ['unavailable', 'Serviço temporariamente indisponível. Tente novamente em instantes.'],
    [
      'network',
      'Não foi possível confirmar se o movimento foi registrado. Tentar de novo usa a mesma chave e não duplica o movimento.',
    ],
    [
      'unexpected',
      'Não foi possível confirmar se o movimento foi registrado. Tentar de novo usa a mesma chave e não duplica o movimento.',
    ],
  ] as const)('%s mostra a mensagem e mantém os dados', async (kind, text) => {
    const { user, onRecorded } = await setup({ responses: { record: failResult(kind) } })
    await fill(user, { qty: '3', why: 'damage' })
    await user.click(submit())
    expect((await screen.findByRole('alert')).textContent).toBe(text)
    expect(quantity().value).toBe('3')
    expect(reason().value).toBe('damage')
    expect(onRecorded).not.toHaveBeenCalled()
  })

  it('validation pede à página para reconsultar o material', async () => {
    const { user, onRefused } = await setup({ responses: { record: failResult('validation') } })
    await fill(user, { qty: '3', why: 'damage' })
    await user.click(submit())
    await screen.findByRole('alert')
    expect(onRefused).toHaveBeenCalledTimes(1)
  })

  it('resultado incerto avisa a página; nova tentativa reutiliza a chave e editar gera outra', async () => {
    const { user, materialStockGateway, onUncertain } = await setup({
      responses: { record: failResult('network') },
    })
    await fill(user, { qty: '3', why: 'damage' })
    await user.click(submit())
    await screen.findByRole('alert')
    expect(onUncertain).toHaveBeenCalledTimes(1)
    await user.click(submit())
    await waitFor(() => expect(materialStockGateway.calls.record).toHaveLength(2))
    expect(materialStockGateway.calls.record.map((call) => call.idempotencyKey)).toEqual([
      'chave-1',
      'chave-1',
    ])
    await fill(user, { unit: 'cm' })
    await user.click(submit())
    await waitFor(() => expect(materialStockGateway.calls.record).toHaveLength(3))
    expect(materialStockGateway.calls.record[2].idempotencyKey).toBe('chave-2')
    expect(materialStockGateway.calls.record[2].request.unitCode).toBe('cm')
  })

  it('not_found avisa a página com a mensagem de indisponibilidade', async () => {
    const { user, onUnavailable } = await setup({ responses: { record: failResult('not_found') } })
    await fill(user, { qty: '3', why: 'damage' })
    await user.click(submit())
    await waitFor(() =>
      expect(onUnavailable).toHaveBeenCalledWith('Este material não está mais disponível.'),
    )
  })
})

describe('MaterialMovementDialog — fechamento', () => {
  it('sem alterações fecha direto', async () => {
    const { user, onClose } = await setup()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('com dados pede confirmação de descarte', async () => {
    const { user, onClose } = await setup()
    await fill(user, { qty: '3' })
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).not.toHaveBeenCalled()
    await user.click(await screen.findByRole('button', { name: 'Descartar alterações' }))
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  })
})
