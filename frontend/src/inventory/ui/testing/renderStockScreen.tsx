// Apenas para testes: renderiza a página de estoque da variante com loja ativa e gateways falsos.
import { createFakeProductGateway } from '../../../catalog/application/testing/fakeProductGateway'
import { PRODUCT_ID } from '../../../catalog/application/testing/fakeProductGateway'
import {
  createFakeVariantGateway,
  variant,
} from '../../../catalog/application/testing/fakeVariantGateway'
import { okResult } from '../../../catalog/application/testing/fakeCategoryGateway'
import { READ, renderProducts } from '../../../catalog/ui/testing/renderProducts'
import { VariantStockScreen } from '../VariantStockScreen'

export const VARIANT_ID = '8d0e7c4a-1b2f-4c3d-9e8f-0a1b2c3d4e5f'
export const SKU = 'CAM-AZUL-M'

export const STOCK_READ = [...READ, 'inventory.stock.read']
export const STOCK_ADJUST = [...STOCK_READ, 'inventory.stock.adjust']

export const stockVariant = (overrides: Parameters<typeof variant>[0] = {}) =>
  variant({ id: VARIANT_ID, productId: PRODUCT_ID, sku: SKU, ...overrides })

/** Página de estoque com a variante `VARIANT_ID` localizável no produto padrão. */
export function renderStockScreen(options: Parameters<typeof renderProducts>[1] = {}) {
  return renderProducts(<VariantStockScreen />, {
    permissions: STOCK_READ,
    productGateway: createFakeProductGateway(),
    variantGateway: createFakeVariantGateway({ list: okResult([stockVariant()]) }),
    ...options,
  })
}
