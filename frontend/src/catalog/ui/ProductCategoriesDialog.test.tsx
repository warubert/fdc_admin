// @vitest-environment jsdom
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deferred, ok } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  categories,
  category,
  createFakeCategoryGateway,
  failResult as failCategory,
  okResult as okCategories,
  paginate,
  type FakeCategoryResponses,
} from '../application/testing/fakeCategoryGateway'
import {
  createFakeProductGateway,
  failResult,
  okResult,
  PRODUCT_ID,
  type FakeProductResponses,
} from '../application/testing/fakeProductGateway'
import type { Category, CatalogErrorKind } from '../domain/category'
import { ProductCategoriesDialog } from './ProductCategoriesDialog'
import { activeIdentity, READ, renderProducts } from './testing/renderProducts'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  usePathname: () => '/produtos/p1',
}))

afterEach(cleanup)

const roupas = category('roupas', 'Roupas')
const camisetas = category('camisetas', 'Camisetas')
const calcados = category('calcados', 'Calçados')
/** Associada que ficou fora do índice (loja com mais de 1.000 categorias). */
const antiga = category('antiga', 'Antiga')

async function setup({
  associated = [roupas, antiga],
  index = okCategories([roupas, camisetas, calcados]) as FakeCategoryResponses['list'],
  responses = {},
}: {
  associated?: Category[]
  index?: FakeCategoryResponses['list']
  responses?: Partial<FakeProductResponses>
} = {}) {
  const productGateway = createFakeProductGateway({
    listCategories: okResult(associated),
    ...responses,
  })
  const categoryGateway = createFakeCategoryGateway({ list: index })
  const props = { onClose: vi.fn(), onSaved: vi.fn(), onRefresh: vi.fn() }
  const rendered = await renderProducts(
    <ProductCategoriesDialog productId={PRODUCT_ID} associated={associated} {...props} />,
    { productGateway, categoryGateway },
  )
  return { ...rendered, ...props }
}

const checkbox = (name: string) => screen.getByRole('checkbox', { name }) as HTMLInputElement
const save = () => screen.getByRole('button', { name: 'Salvar categorias' }) as HTMLButtonElement

describe('ProductCategoriesDialog', () => {
  it('consulta o índice e mostra as opções no fieldset, com as associadas marcadas', async () => {
    const { categoryGateway } = await setup()
    const dialog = screen.getByRole('dialog', { name: 'Editar categorias' })
    const group = await within(dialog).findByRole('group', { name: 'Categorias' })
    await within(group).findByRole('checkbox', { name: 'Camisetas' })
    expect(
      within(group)
        .getAllByRole('checkbox')
        .map((box) => {
          const input = box as HTMLInputElement
          return [input.labels?.[0]?.textContent, input.checked]
        }),
    ).toEqual([
      ['Antiga', true],
      ['Calçados', false],
      ['Camisetas', false],
      ['Roupas', true],
    ])
    expect(categoryGateway.calls.list.length).toBeGreaterThan(0)
    expect(screen.getByRole('searchbox', { name: 'Filtrar categorias' })).toBeTruthy()
  })

  it('filtra por nome sem esconder as marcadas', async () => {
    const { user } = await setup()
    await screen.findByRole('checkbox', { name: 'Camisetas' })
    await user.type(screen.getByRole('searchbox', { name: 'Filtrar categorias' }), 'calc')
    expect(checkbox('Calçados')).toBeTruthy()
    expect(checkbox('Roupas').checked).toBe(true)
    expect(screen.queryByRole('checkbox', { name: 'Camisetas' })).toBeNull()
  })

  it('envia a lista completa, inclusive a associada fora do índice', async () => {
    const { user, productGateway, onSaved } = await setup()
    await user.click(await screen.findByRole('checkbox', { name: 'Camisetas' }))
    await user.click(save())
    expect(productGateway.calls.replaceCategories).toHaveLength(1)
    expect([...productGateway.calls.replaceCategories[0].categoryIds].sort()).toEqual([
      'antiga',
      'camisetas',
      'roupas',
    ])
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
  })

  it('desmarcar todas envia a lista vazia', async () => {
    const { user, productGateway } = await setup()
    await user.click(await screen.findByRole('checkbox', { name: 'Roupas' }))
    await user.click(checkbox('Antiga'))
    await user.click(save())
    expect(productGateway.calls.replaceCategories[0].categoryIds).toEqual([])
  })

  it('avisa quando o índice está incompleto', async () => {
    await setup({ index: paginate(categories(1000)), associated: [] })
    expect(
      await screen.findByText(
        'A loja tem mais de 1.000 categorias; nem todas aparecem nesta lista.',
      ),
    ).toBeTruthy()
  })

  it('falha do índice mostra "Tentar novamente" e não permite salvar', async () => {
    const { user, categoryGateway } = await setup({ index: failCategory('unavailable') })
    expect(
      await screen.findByText(
        'Serviço temporariamente indisponível. Tente novamente em instantes.',
      ),
    ).toBeTruthy()
    expect(save().disabled).toBe(true)
    categoryGateway.respond('list', okCategories([roupas, camisetas]))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('checkbox', { name: 'Camisetas' })).toBeTruthy()
    expect(save().disabled).toBe(false)
  })

  it('404 informa que nada mudou, recarrega e mantém o diálogo com a seleção restante', async () => {
    const { user, productGateway, categoryGateway, onRefresh, onClose } = await setup({
      responses: { replaceCategories: failResult('not_found') },
    })
    await user.click(await screen.findByRole('checkbox', { name: 'Camisetas' }))
    // Camisetas some da loja antes do envio.
    categoryGateway.respond('list', okCategories([roupas, calcados]))
    const indexLoads = categoryGateway.calls.list.length
    await user.click(save())
    expect(
      await screen.findByText(
        'Uma das categorias escolhidas ou o produto não está mais disponível. Nenhuma categoria foi alterada.',
      ),
    ).toBeTruthy()
    expect(onRefresh).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(categoryGateway.calls.list.length).toBeGreaterThan(indexLoads))
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Camisetas' })).toBeNull())
    expect(checkbox('Roupas').checked).toBe(true)
    expect(onClose).not.toHaveBeenCalled()

    productGateway.respond('replaceCategories', okResult(undefined))
    await user.click(save())
    expect([...productGateway.calls.replaceCategories[1].categoryIds].sort()).toEqual([
      'antiga',
      'roupas',
    ])
  })

  it.each([
    ['forbidden', 'Você não tem permissão para esta ação.', false],
    ['unavailable', 'Serviço temporariamente indisponível. Tente novamente em instantes.', false],
    [
      'network',
      'Não foi possível confirmar se as categorias foram salvas. Confira antes de tentar de novo.',
      true,
    ],
  ] as const)('%s mostra a mensagem sem reenviar (recarga=%s)', async (kind, text, reload) => {
    const { user, productGateway, onRefresh } = await setup({
      responses: { replaceCategories: failResult(kind as CatalogErrorKind) },
    })
    await user.click(await screen.findByRole('checkbox', { name: 'Camisetas' }))
    await user.click(save())
    expect((await screen.findByRole('alert')).textContent).toBe(text)
    expect(productGateway.calls.replaceCategories).toHaveLength(1)
    expect(onRefresh).toHaveBeenCalledTimes(reload ? 1 : 0)
    expect(checkbox('Camisetas').checked).toBe(true)
  })

  it('envia uma única vez enquanto aguarda', async () => {
    const pending = deferred<Result<void>>()
    const { user, productGateway } = await setup({
      responses: { replaceCategories: () => pending.promise },
    })
    await user.click(await screen.findByRole('checkbox', { name: 'Camisetas' }))
    await user.click(save())
    expect(save().disabled).toBe(true)
    await user.click(save())
    expect(productGateway.calls.replaceCategories).toHaveLength(1)
    await act(async () => pending.resolve(okResult(undefined)))
  })

  it('fechar com alterações pede confirmação de descarte', async () => {
    const { user, onClose } = await setup()
    await user.click(await screen.findByRole('checkbox', { name: 'Camisetas' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('escrita retirada por 403 mantém o diálogo com o envio desabilitado', async () => {
    const { user, gateway, onClose } = await setup({
      responses: { replaceCategories: failResult('forbidden') },
    })
    await user.click(await screen.findByRole('checkbox', { name: 'Camisetas' }))
    gateway.respond('getIdentity', ok(activeIdentity(READ)))
    await user.click(save())
    expect(await screen.findByText('Você não tem permissão para esta ação.')).toBeTruthy()
    await waitFor(() => expect(save().disabled).toBe(true))
    expect(screen.getByRole('dialog', { name: 'Editar categorias' })).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
  })
})
