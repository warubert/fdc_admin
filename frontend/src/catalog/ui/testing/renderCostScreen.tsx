// Apenas para testes: renderiza a ficha de custos da variante com loja ativa e gateways falsos.
import { okResult } from '../../application/testing/fakeCategoryGateway'
import { createFakeProductGateway, PRODUCT_ID } from '../../application/testing/fakeProductGateway'
import { createFakeVariantGateway, variant } from '../../application/testing/fakeVariantGateway'
import { VariantCostScreen } from '../VariantCostScreen'
import { READ, READ_WRITE, renderProducts } from './renderProducts'

export const VARIANT_ID = '8d0e7c4a-1b2f-4c3d-9e8f-0a1b2c3d4e5f'
export const SKU = 'CAM-AZUL-M'
export const COST_READ = READ
export const COST_WRITE = READ_WRITE
export const COST_WRITE_MATERIALS = [...READ_WRITE, 'materials.read']

export const costVariant = (overrides: Parameters<typeof variant>[0] = {}) =>
  variant({ id: VARIANT_ID, productId: PRODUCT_ID, sku: SKU, ...overrides })

/** Página de custos com a variante `VARIANT_ID` localizável no produto padrão. */
export function renderCostScreen(options: Parameters<typeof renderProducts>[1] = {}) {
  return renderProducts(<VariantCostScreen />, {
    permissions: COST_READ,
    productGateway: createFakeProductGateway(),
    variantGateway: createFakeVariantGateway({ list: okResult([costVariant()]) }),
    ...options,
  })
}
