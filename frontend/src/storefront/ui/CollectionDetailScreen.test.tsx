// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  UnsavedChangesContext,
  type UnsavedChangesContextValue,
} from '../../identity/ui/unsavedChangesContext'
import { mockSortableRects, moveByKeyboard } from '../../shared/ui/testing/sortableRects'
import {
  collection,
  COLLECTION_ID,
  createFakeStorefrontGateway,
  publishedProduct,
  storefrontFail,
  storefrontOk,
} from '../application/testing/fakeStorefrontGateway'
import { CollectionCreateScreen } from './CollectionCreateScreen'
import { CollectionDetailScreen } from './CollectionDetailScreen'
import { READ, READ_MANAGE, renderStorefront } from './testing/renderStorefront'

const navigation = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: {} as Record<string, string>,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useParams: () => navigation.params,
  usePathname: () => '/vitrine/colecoes',
}))

beforeEach(() => {
  navigation.router.push.mockReset()
  navigation.params = { colecaoId: COLLECTION_ID }
  mockSortableRects()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const published = storefrontOk({
  total: 2,
  items: [
    publishedProduct({ productId: 'a', name: 'Camiseta' }),
    publishedProduct({ productId: 'b', name: 'Calça' }),
  ],
})

async function show(resource = collection({ productIds: ['a', 'b', 'x'] }), perms = READ_MANAGE) {
  const storefrontGateway = createFakeStorefrontGateway({ listPublished: published })
  storefrontGateway.respond('getCollection', storefrontOk(resource))
  const setDirty = vi.fn()
  const context: UnsavedChangesContextValue = {
    setDirty,
    isDirty: () => false,
    confirmDiscard: () => Promise.resolve(true),
  }
  const rendered = await renderStorefront(
    <UnsavedChangesContext.Provider value={context}>
      <CollectionDetailScreen />
    </UnsavedChangesContext.Provider>,
    { storefrontGateway, permissions: perms },
  )
  return { ...rendered, setDirty }
}

const dialog = () => within(screen.getByRole('dialog'))
const list = () => screen.findByRole('list', { name: 'Produtos da coleção' })
const names = () =>
  within(screen.getByRole('list', { name: 'Produtos da coleção' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)

describe('CollectionCreateScreen', () => {
  it('cria e navega; endereço repetido fica no campo', async () => {
    const storefrontGateway = createFakeStorefrontGateway()
    storefrontGateway.respond(
      'createCollection',
      storefrontFail('conflict', 'collection_slug_taken'),
    )
    const { user } = await renderStorefront(<CollectionCreateScreen />, { storefrontGateway })
    fireEvent.change(screen.getByRole('textbox', { name: 'Nome' }), { target: { value: 'V' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Endereço' }), {
      target: { value: 'v' },
    })
    await user.click(screen.getByRole('button', { name: 'Criar coleção' }))
    expect(screen.getByText('Já existe uma coleção com este endereço.')).toBeTruthy()
    storefrontGateway.respond('createCollection', storefrontOk(collection()))
    await user.click(screen.getByRole('button', { name: 'Criar coleção' }))
    expect(navigation.router.push).toHaveBeenCalledWith(`/vitrine/colecoes/${COLLECTION_ID}`)
  })

  it('criação ambígua trava o envio até confirmar que conferiu a lista', async () => {
    const storefrontGateway = createFakeStorefrontGateway()
    storefrontGateway.respond('createCollection', storefrontFail('network'))
    const { user } = await renderStorefront(<CollectionCreateScreen />, { storefrontGateway })
    fireEvent.change(screen.getByRole('textbox', { name: 'Nome' }), { target: { value: 'V' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Endereço' }), {
      target: { value: 'v' },
    })
    await user.click(screen.getByRole('button', { name: 'Criar coleção' }))
    await screen.findByText(/Não foi possível confirmar a criação/)
    expect(screen.getByRole('button', { name: 'Criar coleção' })).toHaveProperty('disabled', true)
    await user.click(screen.getByRole('button', { name: 'Já conferi a lista' }))
    expect(screen.getByRole('button', { name: 'Criar coleção' })).toHaveProperty('disabled', false)
    expect(storefrontGateway.calls.createCollection).toHaveLength(1)
  })
})

describe('CollectionDetailScreen', () => {
  it('mostra os nomes e marca quem não aparece na loja', async () => {
    await show()
    await list()
    await waitFor(() => expect(names()[0]).toContain('Camiseta'))
    expect(names()[2]).toContain('Produto fora da vitrine')
    expect(names()[2]).toContain('Não aparece na loja')
    expect(screen.getByText('Produtos (3 de 200)')).toBeTruthy()
    expect(screen.getByText('As alterações da coleção valem na hora, sem rascunho.')).toBeTruthy()
  })

  it('reordena por teclado, marca não salvo e envia a permutação completa', async () => {
    const { user, storefrontGateway, setDirty } = await show()
    storefrontGateway.respond(
      'reorderCollectionProducts',
      storefrontOk(collection({ productIds: ['b', 'a', 'x'] })),
    )
    await waitFor(() => expect(names()[0]).toContain('Camiseta'))
    await moveByKeyboard(user, screen.getByRole('button', { name: 'Mover Camiseta' }), 1)
    expect(setDirty).toHaveBeenLastCalledWith(expect.any(String), true)
    await user.click(screen.getByRole('button', { name: 'Descartar ordem' }))
    expect(names()[0]).toContain('Camiseta')
    await moveByKeyboard(user, screen.getByRole('button', { name: 'Mover Camiseta' }), 1)
    await user.click(screen.getByRole('button', { name: 'Salvar ordem' }))
    expect(storefrontGateway.calls.reorderCollectionProducts[0]).toEqual([
      COLLECTION_ID,
      ['b', 'a', 'x'],
    ])
    expect(screen.queryByRole('button', { name: 'Salvar ordem' })).toBeNull()
  })

  it('acrescenta pelo seletor e remove', async () => {
    const { user, storefrontGateway } = await show(collection({ productIds: ['a'] }))
    storefrontGateway.respond(
      'addCollectionProduct',
      storefrontFail('conflict', 'collection_product_duplicate'),
    )
    await user.click(await screen.findByRole('button', { name: 'Acrescentar produtos' }))
    await user.click(await dialog().findByRole('button', { name: 'Acrescentar Calça' }))
    expect(dialog().getByRole('alert').textContent).toBe('Este produto já está na coleção.')
    await user.click(dialog().getByRole('button', { name: 'Fechar' }))
    await user.click(await screen.findByRole('button', { name: 'Remover Camiseta' }))
    expect(storefrontGateway.calls.removeCollectionProduct[0]).toEqual([COLLECTION_ID, 'a'])
    expect(await screen.findByText('Nenhum produto na coleção.')).toBeTruthy()
  })

  it('bloqueia o endereço publicada e explica a exclusão recusada', async () => {
    const { user, storefrontGateway } = await show(collection({ status: 'published' }))
    expect(await screen.findByRole('textbox', { name: 'Endereço' })).toHaveProperty(
      'readOnly',
      true,
    )
    expect(screen.getByText('Retire a coleção da vitrine para mudar o endereço.')).toBeTruthy()
    storefrontGateway.respond('deleteCollection', storefrontFail('conflict', 'collection_in_use'))
    await user.click(screen.getByRole('button', { name: 'Excluir coleção…' }))
    await user.click(dialog().getByRole('button', { name: 'Excluir' }))
    expect(dialog().getByRole('alert').textContent).toBe(
      'A coleção é usada na homepage. Remova a seção antes de excluir.',
    )
  })

  it('404 mostra "Coleção não encontrada."', async () => {
    const storefrontGateway = createFakeStorefrontGateway()
    storefrontGateway.respond('getCollection', storefrontFail('not_found'))
    await renderStorefront(<CollectionDetailScreen />, { storefrontGateway })
    expect(await screen.findByText('Coleção não encontrada.')).toBeTruthy()
  })

  it('auditor não tem alças nem botões', async () => {
    await show(collection({ productIds: ['a'] }), READ)
    await waitFor(() => expect(names()[0]).toContain('Camiseta'))
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
  })
})
