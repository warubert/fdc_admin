// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeEntityPhotoGateway,
  createFakePhotoGateways,
  entityPhoto,
} from '../../media/application/testing/fakeEntityPhotoGateway'
import { okResult } from '../application/testing/fakeCategoryGateway'
import {
  createFakeProductGateway,
  product,
  PRODUCT_ID,
} from '../application/testing/fakeProductGateway'
import { ProductDetailScreen } from './ProductDetailScreen'
import {
  READ,
  renderProducts,
  resetNavigation,
  type ProductsNavigation,
} from './testing/renderProducts'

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

beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID }))
afterEach(cleanup)

const render = (options: Parameters<typeof renderProducts>[1] = {}) =>
  renderProducts(<ProductDetailScreen />, options)

const withPhoto = () =>
  createFakeProductGateway({ get: okResult(product({ photo: entityPhoto() })) })
const section = () => screen.getByRole('region', { name: 'Foto' })
const png = () => new File(['x'], 'foto.png', { type: 'image/png' })

describe('ProductDetailScreen — foto do produto', () => {
  it('exibe a foto do produto', async () => {
    const { photoGateways } = await render({ productGateway: withPhoto() })
    const image = await screen.findByRole('img', { name: 'Foto de Camiseta básica' })
    expect(image.getAttribute('src')).toBe('blob:foto-1')
    expect(photoGateways.product.calls.download).toEqual([PRODUCT_ID])
  })

  it('somente leitura: sem envio', async () => {
    await render({ permissions: READ })
    await screen.findByRole('heading', { level: 1, name: 'Camiseta básica' })
    expect(within(section()).getByText('Nenhuma foto.')).toBeTruthy()
    expect(screen.queryByLabelText('Enviar foto')).toBeNull()
  })

  it('envia a foto pelo gateway do produto', async () => {
    const { user, photoGateways } = await render()
    const file = png()
    await user.upload(await screen.findByLabelText('Enviar foto'), file)
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Foto salva.'))
    expect(photoGateways.product.calls.upload).toEqual([{ id: PRODUCT_ID, file }])
    expect(photoGateways.material.calls.upload).toEqual([])
    expect(await screen.findByRole('img', { name: 'Foto de Camiseta básica' })).toBeTruthy()
  })

  it('produto removido durante o envio: mensagem e nova consulta', async () => {
    const productGateway = createFakeProductGateway()
    const { user } = await render({
      productGateway,
      photoGateways: createFakePhotoGateways({
        product: createFakeEntityPhotoGateway({
          upload: { ok: false, error: { kind: 'not_found' } },
        }),
      }),
    })
    await user.upload(await screen.findByLabelText('Enviar foto'), png())
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Este produto não está mais disponível.',
    )
    await waitFor(() => expect(productGateway.calls.get.length).toBe(2))
  })
})
