// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeEntityPhotoGateway,
  createFakePhotoGateways,
  entityPhoto,
} from '../../media/application/testing/fakeEntityPhotoGateway'
import {
  createFakeMaterialGateway,
  MATERIAL_ID,
  materialDetails,
  okResult,
} from '../application/testing/fakeMaterialGateway'
import { MaterialDetailScreen } from './MaterialDetailScreen'
import {
  READ,
  renderMaterials,
  resetNavigation,
  type MaterialsNavigation,
} from './testing/renderMaterials'

const navigation = vi.hoisted((): MaterialsNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/materiais',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { materialId: MATERIAL_ID }))
afterEach(cleanup)

const render = (options: Parameters<typeof renderMaterials>[1] = {}) =>
  renderMaterials(<MaterialDetailScreen />, options)

const withPhoto = () =>
  createFakeMaterialGateway({ get: okResult(materialDetails({ photo: entityPhoto() })) })

const section = () => screen.getByRole('region', { name: 'Foto' })
const png = (size = 10) => new File([new Uint8Array(size)], 'foto.png', { type: 'image/png' })

describe('MaterialDetailScreen — foto', () => {
  it('sem foto: mostra o aviso e não baixa nada', async () => {
    const { photoGateways } = await render()
    await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })
    expect(within(section()).getByText('Nenhuma foto.')).toBeTruthy()
    expect(photoGateways.material.calls.download).toEqual([])
  })

  it('com foto: exibe a imagem baixada com o token', async () => {
    const { photoGateways } = await render({ materialGateway: withPhoto() })
    const image = await screen.findByRole('img', { name: 'Foto de Tecido algodão' })
    expect(image.getAttribute('src')).toBe('blob:foto-1')
    expect(photoGateways.material.calls.download).toEqual([MATERIAL_ID])
  })

  it('falha no download mostra a mensagem no lugar da imagem', async () => {
    await render({
      materialGateway: withPhoto(),
      photoGateways: createFakePhotoGateways({
        material: createFakeEntityPhotoGateway({
          download: { ok: false, error: { kind: 'unavailable' } },
        }),
      }),
    })
    expect(await screen.findByText('Não foi possível carregar a foto.')).toBeTruthy()
  })

  it('somente leitura: sem envio nem remoção', async () => {
    await render({ permissions: READ, materialGateway: withPhoto() })
    await screen.findByRole('img', { name: 'Foto de Tecido algodão' })
    expect(within(section()).queryByLabelText(/foto/i, { selector: 'input' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Remover foto' })).toBeNull()
  })

  it('envia a foto, avisa e passa a exibi-la', async () => {
    const { user, photoGateways } = await render()
    const input = await screen.findByLabelText('Enviar foto')
    const file = png()
    await user.upload(input, file)
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Foto salva.'))
    expect(photoGateways.material.calls.upload).toEqual([{ id: MATERIAL_ID, file }])
    expect(await screen.findByRole('img', { name: 'Foto de Tecido algodão' })).toBeTruthy()
    expect(screen.getByLabelText('Trocar foto')).toBeTruthy()
  })

  it('trocar a foto revoga a URL anterior e baixa a nova', async () => {
    const { user, objectUrls } = await render({ materialGateway: withPhoto() })
    await screen.findByRole('img', { name: 'Foto de Tecido algodão' })
    await user.upload(screen.getByLabelText('Trocar foto'), png())
    await waitFor(() =>
      expect(screen.getByRole('img', { name: 'Foto de Tecido algodão' }).getAttribute('src')).toBe(
        'blob:foto-2',
      ),
    )
    expect(objectUrls.revoked).toContain('blob:foto-1')
    expect([...objectUrls.live]).toEqual(['blob:foto-2'])
  })

  it('arquivo de outro tipo é recusado antes do envio', async () => {
    const { photoGateways } = await render()
    const input = await screen.findByLabelText('Enviar foto')
    fireEvent.change(input, {
      target: { files: [new File(['x'], 'foto.gif', { type: 'image/gif' })] },
    })
    expect((await screen.findByRole('alert')).textContent).toBe('Use uma imagem JPEG, PNG ou WebP.')
    expect(photoGateways.material.calls.upload).toEqual([])
  })

  it('recusa do servidor mostra o motivo e recarrega o material', async () => {
    const materialGateway = createFakeMaterialGateway()
    const { user } = await render({
      materialGateway,
      photoGateways: createFakePhotoGateways({
        material: createFakeEntityPhotoGateway({
          upload: { ok: false, error: { kind: 'validation', reason: 'photo_too_large' } },
        }),
      }),
    })
    const reads = () => materialGateway.calls.get.length
    await user.upload(await screen.findByLabelText('Enviar foto'), png())
    expect((await screen.findByRole('alert')).textContent).toBe('A foto passa do limite de 5 MiB.')
    await waitFor(() => expect(reads()).toBe(2))
  })

  it('remove a foto após confirmar', async () => {
    const { user, photoGateways, objectUrls } = await render({ materialGateway: withPhoto() })
    await screen.findByRole('img', { name: 'Foto de Tecido algodão' })
    await user.click(screen.getByRole('button', { name: 'Remover foto' }))
    const dialog = screen.getByRole('dialog', { name: 'Remover foto?' })
    await user.click(within(dialog).getByRole('button', { name: 'Remover' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Foto removida.'))
    expect(photoGateways.material.calls.remove).toEqual([MATERIAL_ID])
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(within(section()).getByText('Nenhuma foto.')).toBeTruthy()
    expect(objectUrls.live.size).toBe(0)
  })

  it('cancelar a remoção não chama o servidor', async () => {
    const { user, photoGateways } = await render({ materialGateway: withPhoto() })
    await user.click(await screen.findByRole('button', { name: 'Remover foto' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(photoGateways.material.calls.remove).toEqual([])
  })
})
