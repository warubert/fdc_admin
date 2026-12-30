// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildIdentity,
  deferred,
  membership,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import { sessionEnded } from '../../identity/state/events'
import type { Result } from '../application/ports'
import {
  createFakeProductGateway,
  failResult,
  okResult,
  product,
  type FakeProductResponses,
} from '../application/testing/fakeProductGateway'
import type { CatalogErrorKind } from '../domain/category'
import { ProductFormDialog } from './ProductFormDialog'
import { renderProducts } from './testing/renderProducts'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  usePathname: () => '/produtos',
}))

afterEach(cleanup)

const editing = product({
  id: 'p1',
  name: 'Camiseta básica',
  slug: 'camiseta-basica',
  description: 'Algodão orgânico.',
  price: '89.90',
  requiresHeight: false,
  package: { weightGrams: 300, heightCm: 4, widthCm: 25, lengthCm: 30 },
})

async function setup(
  mode: 'create' | 'edit',
  responses: Partial<Pick<FakeProductResponses, 'create' | 'update'>> = {},
) {
  const productGateway = createFakeProductGateway(responses)
  const props = {
    onClose: vi.fn(),
    onSaved: vi.fn(),
    onRefresh: vi.fn(),
    onUnavailable: vi.fn(),
  }
  const ui =
    mode === 'create' ? (
      <ProductFormDialog mode="create" {...props} />
    ) : (
      <ProductFormDialog mode="edit" product={editing} {...props} />
    )
  const rendered = await renderProducts(ui, { productGateway })
  return { ...rendered, ...props }
}

const nameInput = () => screen.getByRole('textbox', { name: /Nome/ }) as HTMLInputElement
const slugInput = () => screen.getByRole('textbox', { name: /Slug/ }) as HTMLInputElement
const descriptionInput = () =>
  screen.getByRole('textbox', { name: /Descrição/ }) as HTMLTextAreaElement
const priceInput = () => screen.getByRole('textbox', { name: /Preço/ }) as HTMLInputElement
const heightCheckbox = () =>
  screen.getByRole('checkbox', { name: 'Pedir a altura no checkout' }) as HTMLInputElement
const createButton = () =>
  screen.getByRole('button', { name: 'Criar produto' }) as HTMLButtonElement
const saveButton = () =>
  screen.getByRole('button', { name: 'Salvar alterações' }) as HTMLButtonElement

describe('ProductFormDialog — criação', () => {
  it('abre com foco no nome e o texto de ajuda do slug', async () => {
    await setup('create')
    expect(screen.getByRole('dialog', { name: 'Novo produto' })).toBeTruthy()
    expect(document.activeElement).toBe(nameInput())
    expect(screen.getByText('Opcional. Em branco, será gerado a partir do nome.')).toBeTruthy()
  })

  it('nome vazio bloqueia o envio com erro no campo', async () => {
    const { user, productGateway } = await setup('create')
    await user.type(nameInput(), '   ')
    await user.click(createButton())
    expect(nameInput().getAttribute('aria-invalid')).toBe('true')
    const describedBy = nameInput().getAttribute('aria-describedby')!
    expect(document.getElementById(describedBy)?.textContent).toBe('Informe o nome.')
    expect(productGateway.calls.create).toHaveLength(0)
  })

  it('envia o nome com slug nulo e informa o id criado', async () => {
    const { user, productGateway, onSaved } = await setup('create', {
      create: okResult({ id: 'novo' }),
    })
    await user.type(nameInput(), 'Camiseta básica')
    await user.click(createButton())
    expect(productGateway.calls.create).toEqual([
      {
        name: 'Camiseta básica',
        slug: null,
        description: null,
        price: null,
        requiresHeight: true,
        package: null,
      },
    ])
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ kind: 'created', id: 'novo' }))
  })

  it('envia descrição e preço no formato do contrato', async () => {
    const { user, productGateway } = await setup('create', { create: okResult({ id: 'novo' }) })
    await user.type(nameInput(), 'Camiseta')
    await user.type(descriptionInput(), 'Algodão')
    await user.type(priceInput(), '1.234,5')
    await user.click(createButton())
    expect(productGateway.calls.create).toEqual([
      {
        name: 'Camiseta',
        slug: null,
        description: 'Algodão',
        price: '1234.5',
        requiresHeight: true,
        package: null,
      },
    ])
  })

  it('pedir a altura vem marcado, com a explicação, e pode ser desmarcado', async () => {
    const { user, productGateway } = await setup('create', { create: okResult({ id: 'novo' }) })
    expect(heightCheckbox().checked).toBe(true)
    const describedBy = heightCheckbox().getAttribute('aria-describedby')!
    expect(document.getElementById(describedBy)?.textContent).toBe(
      'O checkout pede a altura de quem vai usar a peça. Desmarque para peças sem tamanho.',
    )
    await user.type(nameInput(), 'Chaveiro')
    await user.click(heightCheckbox())
    await user.click(createButton())
    expect(productGateway.calls.create[0].requiresHeight).toBe(false)
  })

  it('preço inválido bloqueia o envio com erro no campo', async () => {
    const { user, productGateway } = await setup('create')
    await user.type(nameInput(), 'Camiseta')
    await user.type(priceInput(), '10,999')
    await user.click(createButton())
    expect(priceInput().getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Use no máximo duas casas decimais.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(priceInput()))
    expect(productGateway.calls.create).toHaveLength(0)
  })

  it('descrição acima de 2000 caracteres bloqueia o envio', async () => {
    const { user, productGateway } = await setup('create')
    await user.type(nameInput(), 'Camiseta')
    await user.click(descriptionInput())
    await user.paste('a'.repeat(2001))
    await user.click(createButton())
    expect(descriptionInput().getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Use no máximo 2000 caracteres.')).toBeTruthy()
    expect(productGateway.calls.create).toHaveLength(0)
  })

  it('envia uma única vez enquanto aguarda a resposta', async () => {
    const pending = deferred<Result<{ id: string }>>()
    const { user, productGateway } = await setup('create', { create: () => pending.promise })
    await user.type(nameInput(), 'Camiseta')
    await user.click(createButton())
    expect(createButton().disabled).toBe(true)
    await user.click(createButton())
    expect(productGateway.calls.create).toHaveLength(1)
    await act(async () => pending.resolve(okResult({ id: 'x' })))
  })

  it.each([
    ['conflict', 'slug', 'Este slug já está em uso por outro produto.'],
    [
      'validation',
      'general',
      'Não foi possível salvar. Verifique o nome, a descrição, o preço e as medidas.',
    ],
    [
      'unavailable',
      'general',
      'Serviço temporariamente indisponível. Tente novamente em instantes.',
    ],
    ['unauthorized', 'general', 'Não foi possível confirmar sua sessão. Envie novamente.'],
  ] as const)('%s mostra a mensagem e mantém os dados', async (kind, field, text) => {
    const { user, onSaved, onRefresh } = await setup('create', {
      create: failResult(kind as CatalogErrorKind),
    })
    await user.type(nameInput(), 'Camiseta')
    await user.type(slugInput(), 'camiseta-basica')
    await user.click(createButton())
    const message = await screen.findByText(text)
    if (field === 'slug') {
      expect(slugInput().getAttribute('aria-invalid')).toBe('true')
      expect(slugInput().getAttribute('aria-describedby')).toContain(message.id)
      await waitFor(() => expect(document.activeElement).toBe(slugInput()))
    } else {
      expect(message.getAttribute('role')).toBe('alert')
    }
    expect(nameInput().value).toBe('Camiseta')
    expect(slugInput().value).toBe('camiseta-basica')
    expect(onSaved).not.toHaveBeenCalled()
    expect(onRefresh).not.toHaveBeenCalled()
    expect(createButton().disabled).toBe(false)
  })

  it('401 com a sessão encerrada não mostra a mensagem de reenvio', async () => {
    let end = () => {}
    const { user, store } = await setup('create', {
      create: () => {
        end()
        return failResult('unauthorized')
      },
    })
    end = () => store.dispatch(sessionEnded({ reason: 'expired' }))
    await user.type(nameInput(), 'Camiseta')
    await user.click(createButton())
    await waitFor(() => expect(store.getState().session.status).toBe('anonymous'))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it.each(['network', 'unexpected'] as const)(
    '%s avisa do resultado incerto, pede recarga e não reenvia',
    async (kind) => {
      const { user, productGateway, onRefresh, onSaved } = await setup('create', {
        create: failResult(kind),
      })
      await user.type(nameInput(), 'Camiseta')
      await user.click(createButton())
      expect(
        await screen.findByText(
          'Não foi possível confirmar se o produto foi salvo. Confira antes de tentar de novo.',
        ),
      ).toBeTruthy()
      expect(onRefresh).toHaveBeenCalledTimes(1)
      expect(onSaved).not.toHaveBeenCalled()
      expect(productGateway.calls.create).toHaveLength(1)
      expect(nameInput().value).toBe('Camiseta')
    },
  )

  it('403 recarrega as permissões; sem escrita, o diálogo fica aberto com o envio desabilitado', async () => {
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
    await user.type(nameInput(), 'Camiseta')
    await user.click(createButton())
    expect(await screen.findByText('Você não tem permissão para esta ação.')).toBeTruthy()
    await waitFor(() => expect(createButton().disabled).toBe(true))
    expect(nameInput().value).toBe('Camiseta')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('Cancelar sem alterações fecha direto', async () => {
    const { user, onClose } = await setup('create')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('com alterações, fechar pede confirmação de descarte', async () => {
    const { user, onClose } = await setup('create')
    await user.type(nameInput(), 'Camiseta')
    await user.keyboard('{Escape}')
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Continuar editando' }))
    expect(onClose).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    await user.click(await screen.findByRole('button', { name: 'Descartar alterações' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

describe('ProductFormDialog — edição', () => {
  it('abre preenchido com nome, slug, descrição e preço e a ajuda de edição', async () => {
    await setup('edit')
    expect(screen.getByRole('dialog', { name: 'Editar produto' })).toBeTruthy()
    expect(nameInput().value).toBe('Camiseta básica')
    expect(slugInput().value).toBe('camiseta-basica')
    expect(descriptionInput().value).toBe('Algodão orgânico.')
    expect(priceInput().value).toBe('89,90')
    expect(
      screen.getByText('Alterar o nome não altera o slug. Em branco, o slug atual é mantido.'),
    ).toBeTruthy()
  })

  it('renomear mantém o slug e reenvia descrição e preço atuais (o PUT substitui tudo)', async () => {
    const { user, productGateway, onSaved } = await setup('edit')
    await user.clear(nameInput())
    await user.type(nameInput(), 'Camiseta básica lisa')
    await user.click(saveButton())
    expect(productGateway.calls.update).toEqual([
      {
        id: 'p1',
        input: {
          name: 'Camiseta básica lisa',
          slug: null,
          description: 'Algodão orgânico.',
          price: '89.90',
          requiresHeight: false,
          package: { weightGrams: 300, heightCm: 4, widthCm: 25, lengthCm: 30 },
        },
      },
    ])
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ kind: 'updated', id: 'p1' }))
  })

  it('mostra a opção de pedir a altura como está no produto e envia a mudança', async () => {
    const { user, productGateway } = await setup('edit')
    expect(heightCheckbox().checked).toBe(false)
    await user.click(heightCheckbox())
    await user.click(saveButton())
    expect(productGateway.calls.update[0].input.requiresHeight).toBe(true)
  })

  it('mostra as medidas, com a explicação, e envia a mudança', async () => {
    const { user, productGateway } = await setup('edit')
    const weight = screen.getByLabelText<HTMLInputElement>('Peso (g)')
    expect(weight.value).toBe('300')
    expect(screen.getByText(/o frete do carrinho inteiro usa a tabela por região/)).toBeTruthy()
    await user.clear(weight)
    await user.type(weight, '450')
    await user.click(saveButton())
    expect(productGateway.calls.update[0].input.package).toEqual({
      weightGrams: 450,
      heightCm: 4,
      widthCm: 25,
      lengthCm: 30,
    })
  })

  it('medidas incompletas ou fora do limite bloqueiam o envio', async () => {
    const { user, productGateway } = await setup('edit')
    const weight = screen.getByLabelText<HTMLInputElement>('Peso (g)')
    await user.clear(weight)
    await user.clear(screen.getByLabelText('Altura (cm)'))
    await user.type(screen.getByLabelText('Altura (cm)'), '201')
    await user.click(saveButton())
    expect(screen.getByText('Preencha os quatro campos ou nenhum.')).toBeTruthy()
    expect(screen.getByText('Use um valor de 1 a 200.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(weight))
    expect(productGateway.calls.update).toEqual([])
  })

  it('limpar o preço envia price nulo', async () => {
    const { user, productGateway } = await setup('edit')
    await user.clear(priceInput())
    await user.click(saveButton())
    expect(productGateway.calls.update[0].input.price).toBeNull()
  })

  it('409 active_variant_needs_price aponta o campo de preço', async () => {
    const { user } = await setup('edit', {
      update: { ok: false, error: { kind: 'conflict', reason: 'active_variant_needs_price' } },
    })
    await user.clear(priceInput())
    await user.click(saveButton())
    const message = await screen.findByText(
      'O produto está ativo e tem variante ativa sem preço próprio. Defina o preço do produto ou o da variante.',
    )
    expect(priceInput().getAttribute('aria-invalid')).toBe('true')
    expect(priceInput().getAttribute('aria-describedby')).toContain(message.id)
    await waitFor(() => expect(document.activeElement).toBe(priceInput()))
  })

  it('404 informa que o produto não está disponível', async () => {
    const { user, onUnavailable, onSaved } = await setup('edit', {
      update: failResult('not_found'),
    })
    await user.type(nameInput(), ' X')
    await user.click(saveButton())
    await waitFor(() => expect(onUnavailable).toHaveBeenCalledTimes(1))
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('409 mostra o conflito de slug com os dados mantidos', async () => {
    const { user } = await setup('edit', { update: failResult('conflict') })
    await user.clear(slugInput())
    await user.type(slugInput(), 'outro')
    await user.click(saveButton())
    expect(await screen.findByText('Este slug já está em uso por outro produto.')).toBeTruthy()
    expect(slugInput().value).toBe('outro')
  })

  it('503 mostra a indisponibilidade com os dados mantidos', async () => {
    const { user } = await setup('edit', { update: failResult('unavailable') })
    await user.type(nameInput(), ' X')
    await user.click(saveButton())
    expect(
      await screen.findByText(
        'Serviço temporariamente indisponível. Tente novamente em instantes.',
      ),
    ).toBeTruthy()
    expect(nameInput().value).toBe('Camiseta básica X')
  })

  it('network avisa do resultado incerto e pede recarga', async () => {
    const { user, onRefresh, productGateway } = await setup('edit', {
      update: failResult('network'),
    })
    await user.type(nameInput(), ' X')
    await user.click(saveButton())
    expect(
      await screen.findByText(
        'Não foi possível confirmar se o produto foi salvo. Confira antes de tentar de novo.',
      ),
    ).toBeTruthy()
    expect(onRefresh).toHaveBeenCalledTimes(1)
    expect(productGateway.calls.update).toHaveLength(1)
  })
})
