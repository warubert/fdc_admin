// Apenas para testes: renderiza a galeria de fotos da variante com loja ativa e gateways falsos.
import { okResult } from '../../application/testing/fakeCategoryGateway'
import { createFakeProductGateway, PRODUCT_ID } from '../../application/testing/fakeProductGateway'
import { createFakeVariantGateway, variant } from '../../application/testing/fakeVariantGateway'
import { VariantPhotosScreen } from '../VariantPhotosScreen'
import { renderProducts } from './renderProducts'

export const VARIANT_ID = '8d0e7c4a-1b2f-4c3d-9e8f-0a1b2c3d4e5f'
export const SKU = 'CAM-AZUL-M'

export const photosVariant = (overrides: Parameters<typeof variant>[0] = {}) =>
  variant({ id: VARIANT_ID, productId: PRODUCT_ID, sku: SKU, ...overrides })

export function renderPhotosScreen(options: Parameters<typeof renderProducts>[1] = {}) {
  return renderProducts(<VariantPhotosScreen />, {
    productGateway: createFakeProductGateway(),
    variantGateway: createFakeVariantGateway({ list: okResult([photosVariant()]) }),
    ...options,
  })
}
