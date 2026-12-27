// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failResult, okResult } from '../application/testing/fakeCategoryGateway'
import { PRODUCT_ID } from '../application/testing/fakeProductGateway'
import {
  createFakeObjectUrls,
  createFakeVariantPhotoGateway,
  variantPhoto,
} from '../application/testing/fakeVariantPhotoGateway'
import {
  READ,
  READ_WRITE,
  resetNavigation,
  type ProductsNavigation,
} from './testing/renderProducts'
import { renderPhotosScreen, SKU, VARIANT_ID } from './testing/renderPhotosScreen'

const navigation = vi.hoisted((): ProductsNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/produtos',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID, varianteId: VARIANT_ID }))
afterEach(cleanup)

const three = [
  variantPhoto({ id: 'a', variantId: VARIANT_ID, position: 0 }),
  variantPhoto({ id: 'b', variantId: VARIANT_ID, position: 1 }),
  variantPhoto({ id: 'c', variantId: VARIANT_ID, position: 2 }),
]

const gallery = () => screen.getByRole('list', { name: 'Fotos da variante' })
const file = (name: string, type: string, size = 10) =>
  new File([new Uint8Array(size)], name, { type })

describe('VariantPhotosScreen — galeria', () => {
  it('mostra as fotos na ordem, a primeira como principal, com imagens via object URL', async () => {
    const variantPhotoGateway = createFakeVariantPhotoGateway({ list: okResult(three) })
    const objectUrls = createFakeObjectUrls()
    await renderPhotosScreen({ permissions: READ, variantPhotoGateway, objectUrls })
    expect(await screen.findByRole('heading', { level: 1, name: SKU })).toBeTruthy()
    expect(screen.getByText('3 de 20 fotos')).toBeTruthy()
    const first = await within(gallery()).findByRole('img', {
      name: `Foto 1 de ${SKU} (principal)`,
    })
    await waitFor(() => expect(first.getAttribute('src')).toMatch(/^blob:foto-/))
    expect(await within(gallery()).findByRole('img', { name: `Foto 3 de ${SKU}` })).toBeTruthy()
    expect(within(gallery()).getByText('Principal')).toBeTruthy()
    expect(variantPhotoGateway.calls.download.map((call) => call.photoId).sort()).toEqual([
      'a',
      'b',
      'c',
    ])
  })

  it('sem fotos', async () => {
    await renderPhotosScreen({ permissions: READ })
    expect(
      await screen.findByText('Nenhuma foto. A primeira enviada será a principal.'),
    ).toBeTruthy()
  })

  it('leitura: sem envio nem ações', async () => {
    await renderPhotosScreen({
      permissions: READ,
      variantPhotoGateway: createFakeVariantPhotoGateway({ list: okResult(three) }),
    })
    await within(await screen.findByRole('list', { name: 'Fotos da variante' })).findAllByRole(
      'img',
    )
    expect(screen.queryByLabelText('Enviar foto')).toBeNull()
    expect(screen.queryByRole('button', { name: /Remover|Mover|Tornar/ })).toBeNull()
  })

  it('falha ao baixar uma imagem mostra o aviso no lugar dela', async () => {
    await renderPhotosScreen({
      permissions: READ,
      variantPhotoGateway: createFakeVariantPhotoGateway({
        list: okResult([three[0]]),
        download: failResult('network'),
      }),
    })
    expect(await screen.findByText('Não foi possível carregar a imagem.')).toBeTruthy()
  })

  it('ao desmontar (inclusive na saída pela troca de loja) revoga todas as object URLs', async () => {
    const objectUrls = createFakeObjectUrls()
    const { unmount } = await renderPhotosScreen({
      permissions: READ,
      variantPhotoGateway: createFakeVariantPhotoGateway({ list: okResult(three) }),
      objectUrls,
    })
    await waitFor(() => expect(objectUrls.live.size).toBe(3))
    unmount()
    expect(objectUrls.live.size).toBe(0)
  })

  it('sem catalog.products.read nega o acesso', async () => {
    const variantPhotoGateway = createFakeVariantPhotoGateway()
    await renderPhotosScreen({ permissions: ['materials.read'], variantPhotoGateway })
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(variantPhotoGateway.calls.list).toHaveLength(0)
  })
})

describe('VariantPhotosScreen — envio', () => {
  it('envia o arquivo, recarrega a galeria e anuncia', async () => {
    const variantPhotoGateway = createFakeVariantPhotoGateway()
    const { user } = await renderPhotosScreen({ permissions: READ_WRITE, variantPhotoGateway })
    const input = (await screen.findByLabelText('Enviar foto')) as HTMLInputElement
    expect(input.getAttribute('accept')).toBe('image/jpeg,image/png,image/webp')
    variantPhotoGateway.respond(
      'list',
      okResult([variantPhoto({ id: 'p-new', variantId: VARIANT_ID })]),
    )
    const photo = file('foto.png', 'image/png')
    await user.upload(input, photo)
    expect(await screen.findByText('Foto enviada.')).toBeTruthy()
    expect(variantPhotoGateway.calls.upload).toEqual([{ variantId: VARIANT_ID, file: photo }])
    expect(
      await within(gallery()).findByRole('img', { name: `Foto 1 de ${SKU} (principal)` }),
    ).toBeTruthy()
  })

  it.each([
    ['foto.gif', 'image/gif', 10, 'Use uma imagem JPEG, PNG ou WebP.'],
    ['grande.jpg', 'image/jpeg', 5 * 1024 * 1024 + 1, 'A foto precisa ter até 5 MiB.'],
  ])('%s é recusado antes do envio', async (name, type, size, message) => {
    const variantPhotoGateway = createFakeVariantPhotoGateway()
    await renderPhotosScreen({ permissions: READ_WRITE, variantPhotoGateway })
    const input = (await screen.findByLabelText('Enviar foto')) as HTMLInputElement
    // O navegador pode deixar escolher qualquer arquivo; o atributo accept é só uma sugestão.
    fireEvent.change(input, { target: { files: [file(name, type, size)] } })
    expect(await screen.findByText(message)).toBeTruthy()
    expect(variantPhotoGateway.calls.upload).toHaveLength(0)
  })

  it.each([
    [
      { kind: 'conflict', reason: 'photo_limit_reached' },
      'A variante já tem 20 fotos. Remova uma para enviar outra.',
    ],
    [
      { kind: 'validation', reason: 'unsupported_photo_type' },
      'O servidor não reconheceu a imagem. Use JPEG, PNG ou WebP.',
    ],
    [{ kind: 'validation', reason: 'photo_too_large' }, 'A foto passa do limite de 5 MiB.'],
    [{ kind: 'validation' }, 'O servidor recusou o arquivo.'],
  ] as const)('recusa do servidor %j', async (error, message) => {
    const variantPhotoGateway = createFakeVariantPhotoGateway({ upload: { ok: false, error } })
    const { user } = await renderPhotosScreen({ permissions: READ_WRITE, variantPhotoGateway })
    await user.upload(await screen.findByLabelText('Enviar foto'), file('f.png', 'image/png'))
    expect((await screen.findByRole('alert')).textContent).toBe(message)
  })

  it('com 20 fotos o envio some e explica o limite', async () => {
    const twenty = Array.from({ length: 20 }, (_, index) =>
      variantPhoto({ id: `p${index}`, variantId: VARIANT_ID, position: index }),
    )
    await renderPhotosScreen({
      permissions: READ_WRITE,
      variantPhotoGateway: createFakeVariantPhotoGateway({ list: okResult(twenty) }),
    })
    expect(await screen.findByText('20 de 20 fotos')).toBeTruthy()
    expect(screen.queryByLabelText('Enviar foto')).toBeNull()
    expect(
      screen.getByText('Limite de 20 fotos atingido. Remova uma para enviar outra.'),
    ).toBeTruthy()
  })
})

describe('VariantPhotosScreen — ordem e remoção', () => {
  it('mover e tornar principal enviam todos os ids na nova ordem', async () => {
    const variantPhotoGateway = createFakeVariantPhotoGateway({ list: okResult(three) })
    const { user } = await renderPhotosScreen({ permissions: READ_WRITE, variantPhotoGateway })
    await within(await screen.findByRole('list', { name: 'Fotos da variante' })).findAllByRole(
      'img',
    )
    expect(screen.queryByRole('button', { name: 'Mover foto 1 para antes' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Tornar foto 1 principal' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Mover foto 2 para antes' }))
    await waitFor(() => expect(variantPhotoGateway.calls.reorder).toHaveLength(1))
    expect(variantPhotoGateway.calls.reorder[0].photoIds).toEqual(['b', 'a', 'c'])
    expect(await screen.findByText('Ordem das fotos salva.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Tornar foto 3 principal' }))
    await waitFor(() => expect(variantPhotoGateway.calls.reorder).toHaveLength(2))
    expect(variantPhotoGateway.calls.reorder[1].photoIds).toEqual(['c', 'a', 'b'])
    expect(variantPhotoGateway.calls.list.length).toBeGreaterThanOrEqual(3)
  })

  it('remover pede confirmação, remove, revoga a URL e recarrega', async () => {
    const variantPhotoGateway = createFakeVariantPhotoGateway({ list: okResult(three) })
    const objectUrls = createFakeObjectUrls()
    const { user } = await renderPhotosScreen({
      permissions: READ_WRITE,
      variantPhotoGateway,
      objectUrls,
    })
    await waitFor(() => expect(objectUrls.live.size).toBe(3))
    await user.click(screen.getByRole('button', { name: 'Remover foto 2' }))
    const dialog = screen.getByRole('dialog', { name: 'Remover foto?' })
    variantPhotoGateway.respond('list', okResult([three[0], { ...three[2], position: 1 }]))
    await user.click(within(dialog).getByRole('button', { name: 'Remover' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(variantPhotoGateway.calls.remove).toEqual([{ variantId: VARIANT_ID, photoId: 'b' }])
    expect(await screen.findByText('Foto removida.')).toBeTruthy()
    expect(await screen.findByText('2 de 20 fotos')).toBeTruthy()
    expect(objectUrls.live.size).toBe(2)
  })

  it('reordenação recusada recarrega a galeria e avisa', async () => {
    const variantPhotoGateway = createFakeVariantPhotoGateway({
      list: okResult(three),
      reorder: failResult('validation'),
    })
    const { user } = await renderPhotosScreen({ permissions: READ_WRITE, variantPhotoGateway })
    await within(await screen.findByRole('list', { name: 'Fotos da variante' })).findAllByRole(
      'img',
    )
    const loads = variantPhotoGateway.calls.list.length
    await user.click(screen.getByRole('button', { name: 'Mover foto 1 para depois' }))
    expect((await screen.findByRole('alert')).textContent).toBe(
      'A galeria mudou desde que foi carregada. Confira a ordem e tente de novo.',
    )
    await waitFor(() => expect(variantPhotoGateway.calls.list.length).toBe(loads + 1))
  })
})
