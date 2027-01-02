// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildIdentity,
  deferred,
  membership,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import { sessionEnded } from '../../identity/state/events'
import type { Result } from '../application/ports'
import { failResult, okResult } from '../application/testing/fakeProductGateway'
import {
  createFakeVariantGateway,
  variant,
  type FakeVariantResponses,
} from '../application/testing/fakeVariantGateway'
import { loadVariantPage } from '../application/variantThunks'
import type { CatalogError, CatalogErrorKind } from '../domain/category'
import { VariantFormDialog } from './VariantFormDialog'
import { renderProducts } from './testing/renderProducts'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  usePathname: () => '/produtos/p1',
}))

afterEach(cleanup)

const editing = variant({ id: 'v1', productId: 'p1' })

async function setup(
  mode: 'create' | 'edit',
  responses: Partial<FakeVariantResponses> = {},
  list = [editing, variant({ id: 'v2', options: [{ name: 'Tecido', value: 'Algodão' }] })],
) {
  const variantGateway = createFakeVariantGateway({ list: okResult(list), ...responses })
  const props = { onClose: vi.fn(), onSaved: vi.fn(), onRefresh: vi.fn() }
  const onUnavailable = vi.fn()
  const ui =
    mode === 'create' ? (
      <VariantFormDialog mode="create" productId="p1" {...props} />
    ) : (
      <VariantFormDialog
        mode="edit"
        productId="p1"
        variant={editing}
        onUnavailable={onUnavailable}
        {...props}
      />
    )
  const rendered = await renderProducts(ui, { variantGateway })
  await act(() => rendered.store.dispatch(loadVariantPage({ productId: 'p1', page: 1 })))
  return { ...rendered, ...props, onUnavailable }
}

const skuInput = () => screen.getByRole('textbox', { name: /SKU/ }) as HTMLInputElement
const nameInput = () => screen.getByRole('textbox', { name: /^Nome/ }) as HTMLInputElement
const priceInput = () =>
  screen.getByRole('textbox', { name: 'Preço próprio (R$)' }) as HTMLInputElement
const optionName = (n: number) =>
  screen.getByRole('combobox', { name: `Nome da opção ${n}` }) as HTMLInputElement
const optionValue = (n: number) =>
  screen.getByRole('textbox', { name: `Valor da opção ${n}` }) as HTMLInputElement
const addOption = () => screen.getByRole('button', { name: 'Adicionar opção' })
const submit = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement

type User = Awaited<ReturnType<typeof setup>>['user']

/** Campos obrigatórios da variante: nome e SKU. */
async function fillRequired(user: User, sku = 'x') {
  await user.type(nameInput(), 'Azul M')
  await user.type(skuInput(), sku)
}

async function fillCreate(user: User) {
  await fillRequired(user, 'cam-azul-m')
  await user.click(addOption())
  await user.type(optionName(1), 'Tamanho')
  await user.type(optionValue(1), 'M')
  await user.click(addOption())
  await user.type(optionName(2), 'Cor')
  await user.type(optionValue(2), 'Azul')
}

describe('VariantFormDialog — criação', () => {
  it('abre com foco no nome, ajudas e zero linhas de opção', async () => {
    await setup('create')
    expect(screen.getByRole('dialog', { name: 'Nova variante' })).toBeTruthy()
    expect(document.activeElement).toBe(nameInput())
    expect(
      screen.getByText(
        'Opcional. Em branco, a variante usa o preço do produto. Use vírgula para os centavos. Ex.: 129,90',
      ),
    ).toBeTruthy()
    expect(screen.getByText('Obrigatório. Será salvo em maiúsculas.')).toBeTruthy()
    expect(
      screen.getByText(
        'Opcional. Ex.: Tamanho = M, Cor = Azul. Deixe sem opções para um item único.',
      ),
    ).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Opções' })).toBeTruthy()
    expect(screen.queryByRole('combobox', { name: 'Nome da opção 1' })).toBeNull()
  })

  it('envia SKU e todas as opções, na ordem', async () => {
    const { user, variantGateway, onSaved } = await setup('create')
    await fillCreate(user)
    await user.click(submit('Criar variante'))
    expect(variantGateway.calls.create).toEqual([
      {
        productId: 'p1',
        input: {
          name: 'Azul M',
          sku: 'cam-azul-m',
          price: null,
          options: [
            { name: 'Tamanho', value: 'M' },
            { name: 'Cor', value: 'Azul' },
          ],
        },
      },
    ])
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('created'))
  })

  it('cria sem opções', async () => {
    const { user, variantGateway } = await setup('create')
    await fillRequired(user, 'cam-unica')
    await user.click(submit('Criar variante'))
    expect(variantGateway.calls.create[0].input).toEqual({
      name: 'Azul M',
      sku: 'cam-unica',
      options: [],
      price: null,
    })
  })

  it('envia o preço próprio no formato do contrato', async () => {
    const { user, variantGateway } = await setup('create')
    await fillRequired(user)
    await user.type(priceInput(), '99,9')
    await user.click(submit('Criar variante'))
    expect(variantGateway.calls.create[0].input.price).toBe('99.9')
  })

  it('preço inválido bloqueia o envio com erro no campo', async () => {
    const { user, variantGateway } = await setup('create')
    await fillRequired(user)
    await user.type(priceInput(), '-1')
    await user.click(submit('Criar variante'))
    expect(variantGateway.calls.create).toHaveLength(0)
    expect(priceInput().getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('O preço não pode ser negativo.')).toBeTruthy()
    expect(document.activeElement).toBe(priceInput())
  })

  it('409 active_variant_needs_price aponta o campo de preço', async () => {
    const { user } = await setup('create', {
      create: { ok: false, error: { kind: 'conflict', reason: 'active_variant_needs_price' } },
    })
    await fillRequired(user)
    await user.click(submit('Criar variante'))
    const message = await screen.findByText(
      'O produto está ativo e não tem preço. Defina o preço desta variante ou o do produto.',
    )
    expect(priceInput().getAttribute('aria-describedby')).toContain(message.id)
    await waitFor(() => expect(document.activeElement).toBe(priceInput()))
  })

  it('remove uma linha pelo botão rotulado', async () => {
    const { user, variantGateway } = await setup('create')
    await fillCreate(user)
    await user.click(screen.getByRole('button', { name: 'Remover opção 1' }))
    expect(optionName(1).value).toBe('Cor')
    await user.click(submit('Criar variante'))
    expect(variantGateway.calls.create[0].input.options).toEqual([{ name: 'Cor', value: 'Azul' }])
  })

  it('valida nome, SKU e linhas antes do envio, com foco no primeiro campo inválido', async () => {
    const { user, variantGateway } = await setup('create')
    await user.click(addOption())
    await user.click(addOption())
    await user.type(optionName(1), 'Cor')
    await user.type(optionName(2), ' cor ')
    await user.type(optionValue(1), 'Azul')
    await user.click(submit('Criar variante'))
    expect(variantGateway.calls.create).toHaveLength(0)
    expect(skuInput().getAttribute('aria-invalid')).toBe('true')
    expect(
      document.getElementById(skuInput().getAttribute('aria-describedby')!.split(' ')[0])
        ?.textContent,
    ).toBe('Informe o SKU.')
    expect(optionName(1).getAttribute('aria-invalid')).toBe('true')
    expect(optionName(2).getAttribute('aria-invalid')).toBe('true')
    expect(screen.getAllByText('Nome de opção repetido.')).toHaveLength(2)
    expect(optionValue(2).getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Informe o valor da opção.')).toBeTruthy()
    expect(nameInput().getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Informe o nome.')).toBeTruthy()
    expect(document.activeElement).toBe(nameInput())
  })

  it('nome vazio na linha é obrigatório', async () => {
    const { user } = await setup('create')
    await fillRequired(user)
    await user.click(addOption())
    await user.type(optionValue(1), 'M')
    await user.click(submit('Criar variante'))
    expect(screen.getByText('Informe o nome da opção.')).toBeTruthy()
    expect(document.activeElement).toBe(optionName(1))
  })

  it('sugere nomes de opção já usados', async () => {
    const { user } = await setup('create')
    await user.click(addOption())
    const listId = optionName(1).getAttribute('list')!
    const options = Array.from(document.getElementById(listId)!.querySelectorAll('option')).map(
      (option) => option.getAttribute('value'),
    )
    expect(options).toEqual(['Cor', 'Tamanho', 'Tecido'])
  })

  it('envia uma única vez enquanto aguarda a resposta', async () => {
    const pending = deferred<Result<{ id: string }>>()
    const { user, variantGateway } = await setup('create', { create: () => pending.promise })
    await fillRequired(user)
    await user.click(submit('Criar variante'))
    expect(submit('Criar variante').disabled).toBe(true)
    await user.click(submit('Criar variante'))
    expect(variantGateway.calls.create).toHaveLength(1)
    await act(async () => pending.resolve(okResult({ id: 'x' })))
  })

  const conflict = (reason?: CatalogError['reason']): Result<never> => ({
    ok: false,
    error: reason ? { kind: 'conflict', reason } : { kind: 'conflict' },
  })

  it('SKU repetido aparece no campo SKU', async () => {
    const { user } = await setup('create', { create: conflict('duplicate_sku') })
    await fillCreate(user)
    await user.click(submit('Criar variante'))
    const message = await screen.findByText(
      'Este SKU já é usado por outra variante da loja, inclusive arquivada.',
    )
    expect(skuInput().getAttribute('aria-invalid')).toBe('true')
    expect(skuInput().getAttribute('aria-describedby')).toContain(message.id)
    await waitFor(() => expect(document.activeElement).toBe(skuInput()))
    expect(optionName(2).value).toBe('Cor')
  })

  it('combinação repetida aparece junto às opções', async () => {
    const { user } = await setup('create', { create: conflict('duplicate_variant_combination') })
    await fillCreate(user)
    await user.click(submit('Criar variante'))
    const message = await screen.findByText('Outra variante deste produto já tem essas opções.')
    expect(
      screen.getByRole('group', { name: 'Opções' }).getAttribute('aria-describedby'),
    ).toContain(message.id)
  })

  it('conflito sem reason vira erro geral', async () => {
    const { user } = await setup('create', { create: conflict() })
    await fillRequired(user)
    await user.click(submit('Criar variante'))
    const message = await screen.findByText(
      'Não foi possível salvar: a variante conflita com outra existente.',
    )
    expect(message.getAttribute('role')).toBe('alert')
  })

  it.each([
    ['not_found', 'Este produto não está disponível.', true],
    ['unavailable', 'Serviço temporariamente indisponível. Tente novamente em instantes.', false],
    ['unauthorized', 'Não foi possível confirmar sua sessão. Envie novamente.', false],
    [
      'network',
      'Não foi possível confirmar se a variante foi salva. Confira antes de tentar de novo.',
      true,
    ],
  ] as const)(
    '%s mostra a mensagem, mantém os dados e recarrega=%s',
    async (kind, text, reload) => {
      const { user, onRefresh, variantGateway } = await setup('create', {
        create: failResult(kind as CatalogErrorKind),
      })
      await fillCreate(user)
      await user.click(submit('Criar variante'))
      expect(await screen.findByText(text)).toBeTruthy()
      expect(skuInput().value).toBe('cam-azul-m')
      expect(optionValue(2).value).toBe('Azul')
      expect(onRefresh).toHaveBeenCalledTimes(reload ? 1 : 0)
      expect(variantGateway.calls.create).toHaveLength(1)
    },
  )

  it('401 com a sessão encerrada não mostra mensagem', async () => {
    let end = () => {}
    const { user, store } = await setup('create', {
      create: () => {
        end()
        return failResult('unauthorized')
      },
    })
    end = () => store.dispatch(sessionEnded({ reason: 'expired' }))
    await fillRequired(user)
    await user.click(submit('Criar variante'))
    await waitFor(() => expect(store.getState().session.status).toBe('anonymous'))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('403 sem escrita mantém o diálogo com o envio desabilitado', async () => {
    const { user, gateway, onClose } = await setup('create', { create: failResult('forbidden') })
    gateway.respond(
      'getIdentity',
      ok(
        buildIdentity({
          activeTenantId: 'tenant-a',
          memberships: [membership({ permissions: ['catalog.products.read'] })],
        }),
      ),
    )
    await fillRequired(user)
    await user.click(submit('Criar variante'))
    expect(await screen.findByText('Você não tem permissão para esta ação.')).toBeTruthy()
    await waitFor(() => expect(submit('Criar variante').disabled).toBe(true))
    expect(onClose).not.toHaveBeenCalled()
  })

  it('com alterações, fechar pede confirmação de descarte', async () => {
    const { user, onClose } = await setup('create')
    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

describe('VariantFormDialog — edição', () => {
  it('abre com nome, SKU, preço próprio e todas as opções da variante', async () => {
    await setup('edit')
    expect(screen.getByRole('dialog', { name: 'Editar variante' })).toBeTruthy()
    expect(nameInput().value).toBe('Camiseta azul M')
    expect(skuInput().value).toBe('CAM-AZUL-M')
    expect(priceInput().value).toBe('')
    expect(optionName(1).value).toBe('Tamanho')
    expect(optionValue(1).value).toBe('M')
    expect(optionName(2).value).toBe('Cor')
    expect(optionValue(2).value).toBe('Azul')
  })

  it('alterar uma opção envia o conjunto completo (SC-004)', async () => {
    const { user, variantGateway, onSaved } = await setup('edit')
    await user.clear(optionValue(1))
    await user.type(optionValue(1), 'G')
    await user.click(submit('Salvar alterações'))
    expect(variantGateway.calls.update).toEqual([
      {
        productId: 'p1',
        variantId: 'v1',
        input: {
          name: 'Camiseta azul M',
          sku: 'CAM-AZUL-M',
          price: null,
          options: [
            { name: 'Tamanho', value: 'G' },
            { name: 'Cor', value: 'Azul' },
          ],
        },
      },
    ])
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('updated'))
  })

  it('remover uma linha só remove essa opção', async () => {
    const { user, variantGateway } = await setup('edit')
    await user.click(screen.getByRole('button', { name: 'Remover opção 2' }))
    await user.click(submit('Salvar alterações'))
    expect(variantGateway.calls.update[0].input.options).toEqual([{ name: 'Tamanho', value: 'M' }])
  })

  it('404 na edição avisa a página com o texto de indisponível, sem mensagem no diálogo', async () => {
    const { user, onUnavailable, onRefresh } = await setup('edit', {
      update: failResult('not_found'),
    })
    await user.click(submit('Salvar alterações'))
    await waitFor(() =>
      expect(onUnavailable).toHaveBeenCalledWith(
        'Esta variante ou o produto não está mais disponível.',
      ),
    )
    expect(screen.queryByRole('alert')).toBeNull()
    expect(onRefresh).not.toHaveBeenCalled()
  })
})

describe('VariantFormDialog — tom da cor', () => {
  const tones = (n: number) => screen.queryByRole('group', { name: `Tom da opção ${n}` })
  const tone = (name: string) => screen.getByRole('radio', { name }) as HTMLInputElement
  const blue = variant({
    id: 'v3',
    productId: 'p1',
    options: [{ name: 'Cor', value: 'Azul', color: '#1d4e89' }],
  })

  it('a paleta só aparece em opção de cor e o tom escolhido é enviado', async () => {
    const { user, variantGateway } = await setup('create')
    await fillCreate(user)
    expect(tones(1)).toBeNull()
    expect(tones(2)).toBeTruthy()
    expect(tone('Sem tom').checked).toBe(true)
    await user.click(tone('Terracota'))
    expect(tone('Terracota').checked).toBe(true)
    await user.click(submit('Criar variante'))
    expect(variantGateway.calls.create[0].input.options).toStrictEqual([
      { name: 'Tamanho', value: 'M' },
      { name: 'Cor', value: 'Azul', color: '#b5573a' },
    ])
  })

  it('aceita um tom fora da paleta', async () => {
    const { user, variantGateway } = await setup('create')
    await fillCreate(user)
    fireEvent.change(screen.getByLabelText('Outro tom'), { target: { value: '#123abc' } })
    expect(screen.getByText('Tom: #123abc')).toBeTruthy()
    await user.click(submit('Criar variante'))
    expect(variantGateway.calls.create[0].input.options[1].color).toBe('#123abc')
  })

  it('mostra o tom que o produto já tem para a cor, sem reenviar', async () => {
    const { user, variantGateway } = await setup('create', {}, [blue])
    await fillCreate(user)
    expect(tone('Azul').checked).toBe(true)
    await user.click(submit('Criar variante'))
    expect(variantGateway.calls.create[0].input.options[1]).toStrictEqual({
      name: 'Cor',
      value: 'Azul',
    })
  })

  it('"Sem tom" apaga o que o produto tinha', async () => {
    const { user, variantGateway } = await setup('create', {}, [blue])
    await fillCreate(user)
    await user.click(tone('Sem tom'))
    expect(tone('Sem tom').checked).toBe(true)
    await user.click(submit('Criar variante'))
    expect(variantGateway.calls.create[0].input.options[1].color).toBeNull()
  })
})

it('sem tom, "Outro tom" não parte do branco: escolher branco ali também é uma troca', async () => {
  const { user, variantGateway } = await setup('create')
  await fillCreate(user)
  fireEvent.change(screen.getByLabelText('Outro tom'), { target: { value: '#ffffff' } })
  await user.click(screen.getByRole('button', { name: 'Criar variante' }))
  expect(variantGateway.calls.create[0].input.options[1].color).toBe('#ffffff')
})
