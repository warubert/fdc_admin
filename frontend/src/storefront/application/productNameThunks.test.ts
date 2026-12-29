import { describe, expect, it } from 'vitest'
import { createFakeIdentityGateway } from '../../identity/application/testing/fakeIdentityGateway'
import { tenantContextReset } from '../../identity/state/events'
import { makeStore } from '../../store/store'
import {
  createFakeStorefrontGateway,
  publishedProduct,
  storefrontOk,
} from './testing/fakeStorefrontGateway'
import { loadProductNames } from './productNameThunks'

const page = (start: number, count: number, total: number) =>
  storefrontOk({
    total,
    items: Array.from({ length: count }, (_, index) =>
      publishedProduct({ productId: `p${start + index}`, name: `Produto ${start + index}` }),
    ),
  })

function setup() {
  const storefrontGateway = createFakeStorefrontGateway()
  const got: string[] = []
  const productGateway = {
    get: async (id: string) => {
      got.push(id)
      return { ok: true as const, value: { name: `Catálogo ${id}` } as never }
    },
  } as never
  const store = makeStore({
    gateway: createFakeIdentityGateway(),
    storefrontGateway,
    productGateway,
  })
  return { store, storefrontGateway, got }
}

describe('loadProductNames', () => {
  it('lê os publicados em páginas de 100 até o total', async () => {
    const { store, storefrontGateway, got } = setup()
    storefrontGateway.respond('listPublished', ({ offset }: { offset: number }) =>
      offset === 0 ? page(0, 100, 101) : page(100, 1, 101),
    )
    await store.dispatch(loadProductNames({ ids: ['p100'] }))
    expect(storefrontGateway.calls.listPublished.map((call) => [call.limit, call.offset])).toEqual([
      [100, 0],
      [100, 100],
    ])
    expect(store.getState().storefront.productNames.entries.p100).toEqual({
      name: 'Produto 100',
      visible: true,
    })
    expect(got).toEqual([])
  })

  it('para em 10 páginas e não consulta o catálogo sem permissão', async () => {
    const { store, storefrontGateway, got } = setup()
    storefrontGateway.respond('listPublished', page(0, 100, 5000))
    await store.dispatch(loadProductNames({ ids: ['ausente'] }))
    expect(storefrontGateway.calls.listPublished).toHaveLength(10)
    expect(got).toEqual([])
    expect(store.getState().storefront.productNames.entries.ausente).toEqual({
      name: null,
      visible: false,
    })
  })

  it('descarta o resultado de outra versão de contexto', async () => {
    const { store, storefrontGateway } = setup()
    let release = () => {}
    storefrontGateway.respond(
      'listPublished',
      () =>
        new Promise((resolve) => {
          release = () => resolve(page(0, 1, 1))
        }),
    )
    const pending = store.dispatch(loadProductNames({ ids: ['p0'] }))
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    release()
    const result = await pending
    expect(result.meta.requestStatus).toBe('rejected')
    expect(store.getState().storefront.productNames.entries).toEqual({})
  })
})
