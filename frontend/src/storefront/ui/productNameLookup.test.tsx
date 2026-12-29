// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { loadProductNames } from '../application/productNameThunks'
import { renderStorefront, READ_MANAGE } from './testing/renderStorefront'

describe('loadProductNames com o catálogo', () => {
  it('consulta o catálogo só para os ausentes e com catalog.products.read', async () => {
    const got: string[] = []
    const productGateway = {
      get: async (id: string) => {
        got.push(id)
        return { ok: true as const, value: { name: 'Meia' } as never }
      },
    } as never
    const { store } = await renderStorefront(<div />, {
      permissions: [...READ_MANAGE, 'catalog.products.read'],
      deps: { productGateway },
    })
    await store.dispatch(loadProductNames({ ids: ['x'] }))
    expect(got).toEqual(['x'])
    expect(store.getState().storefront.productNames.entries.x).toEqual({
      name: 'Meia',
      visible: false,
    })
  })
})
