// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createFakeProductGateway, product } from '../application/testing/fakeProductGateway'
import { createFakeVariantGateway } from '../application/testing/fakeVariantGateway'
import { failResult, okResult } from '../application/testing/fakeCategoryGateway'
import { PRODUCT_ID, renderCosting, VARIANT_ID } from '../../costing/ui/testing/renderCosting'
import { useContextVariantSku } from './useContextVariantSku'

afterEach(cleanup)

function Probe({ productId, variantId }: { productId: string | null; variantId: string | null }) {
  const sku = useContextVariantSku(productId, variantId)
  return <p>{sku ?? 'sem sku'}</p>
}

const probe = <Probe productId={PRODUCT_ID} variantId={VARIANT_ID} />

describe('useContextVariantSku', () => {
  it('carrega o produto e devolve o SKU da variante', async () => {
    await renderCosting(probe)
    expect(await screen.findByText('CAM-AZUL-M')).toBeTruthy()
  })

  it.each([
    ['sem catalog.products.read', probe, ['costing.read']],
    ['sem produto', <Probe key="p" productId={null} variantId={VARIANT_ID} />, undefined],
    ['sem variante', <Probe key="v" productId={PRODUCT_ID} variantId={null} />, undefined],
  ])('%s: nada é consultado', async (_, ui, permissions) => {
    const { productGateway } = await renderCosting(ui, { permissions })
    expect(screen.getByText('sem sku')).toBeTruthy()
    expect(productGateway.calls.get).toHaveLength(0)
  })

  it('variante de outro produto fica sem SKU', async () => {
    const variantGateway = createFakeVariantGateway({ list: okResult([]) })
    const productGateway = createFakeProductGateway({
      get: okResult(product({ id: PRODUCT_ID })),
    })
    await renderCosting(probe, { variantGateway, productGateway })
    await vi.waitFor(() => expect(variantGateway.calls.list).not.toHaveLength(0))
    expect(screen.getByText('sem sku')).toBeTruthy()
  })

  it('falha na consulta do produto fica sem SKU', async () => {
    const productGateway = createFakeProductGateway({ get: failResult('unavailable') })
    await renderCosting(probe, { productGateway })
    await vi.waitFor(() => expect(productGateway.calls.get).toHaveLength(1))
    expect(screen.getByText('sem sku')).toBeTruthy()
  })
})
