import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadCategoryPage } from '../catalog/application/categoryThunks'
import {
  createFakeCategoryGateway,
  category,
  okResult,
} from '../catalog/application/testing/fakeCategoryGateway'
import { loadProductPage } from '../catalog/application/productThunks'
import {
  createFakeProductGateway,
  product,
} from '../catalog/application/testing/fakeProductGateway'
import {
  createFakeVariantGateway,
  variant,
} from '../catalog/application/testing/fakeVariantGateway'
import { loadVariantPage } from '../catalog/application/variantThunks'
import { issueIdempotencyKey, loadVariantStock } from '../inventory/application/stockThunks'
import { createFakeStockGateway } from '../inventory/application/testing/fakeStockGateway'
import { loadMaterialCategoryPage } from '../materials/application/materialCategoryThunks'
import { loadMaterialPage } from '../materials/application/materialThunks'
import {
  createFakeMaterialCategoryGateway,
  materialCategory,
} from '../materials/application/testing/fakeMaterialCategoryGateway'
import {
  createFakeMaterialGateway,
  material,
} from '../materials/application/testing/fakeMaterialGateway'
import { loadIdentity, login } from '../identity/application/thunks'
import { sessionEnded, tenantContextReset } from '../identity/state/events'
import { initialMaterialStockState } from '../materialStock/state/materialStockSlice'
import type { IdentityGateway } from '../identity/application/ports'
import { loadShippingSettings } from '../shipping/application/shippingThunks'
import {
  createFakeShippingGateway,
  settings,
} from '../shipping/application/testing/fakeShippingGateway'
import { initialShippingState } from '../shipping/state/shippingSlice'
import { loadPublication } from '../storefront/application/publicationThunks'
import {
  createFakeStorefrontGateway,
  PRODUCT_ID as PUBLICATION_ID,
  publication,
} from '../storefront/application/testing/fakeStorefrontGateway'
import { initialStorefrontState } from '../storefront/state/storefrontSlice'
import { loadTeam } from '../team/application/teamThunks'
import {
  createFakeTeamGateway,
  member,
  okResult as okTeam,
} from '../team/application/testing/fakeTeamGateway'
import { initialTeamState } from '../team/state/teamSlice'
import { useAppStore } from './hooks'
import { makeStore } from './store'
import StoreProvider from './StoreProvider'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function minimalGateway(): IdentityGateway {
  return {
    login: async () => ({ ok: false, error: { kind: 'unexpected' } }),
    logout: async () => ({ ok: true, value: undefined }),
    refresh: async () => ({ ok: false, error: { kind: 'unauthorized' } }),
    getIdentity: async () => ({
      ok: true,
      value: {
        user: { id: 'user-1', email: 'pessoa@example.test' },
        memberships: [],
        activeTenantId: null,
      },
    }),
    selectTenant: async () => ({ ok: false, error: { kind: 'unexpected' } }),
    requestPasswordReset: async () => ({ ok: true, value: undefined }),
    confirmPasswordReset: async () => ({ ok: true, value: undefined }),
  }
}

describe('Redux store', () => {
  it('creates an independent store on each call', () => {
    const first = makeStore()
    const second = makeStore()

    expect(first).not.toBe(second)
    expect(Object.keys(first.getState()).sort()).toEqual([
      'categories',
      'content',
      'identity',
      'materialCategories',
      'materialStock',
      'materials',
      'notifications',
      'orders',
      'products',
      'promotions',
      'salesMetrics',
      'session',
      'shipping',
      'stock',
      'storefront',
      'team',
      'variants',
    ])
  })

  it('registra o slice de estoque de materiais vazio e volta ao inicial na troca de loja', () => {
    const store = makeStore()
    expect(store.getState().materialStock).toEqual(initialMaterialStockState)
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    expect(store.getState().materialStock).toEqual(initialMaterialStockState)
  })

  it('registra o slice de estoque vazio e usa o gateway e o gerador de chave injetados', async () => {
    const stockGateway = createFakeStockGateway({
      getBalance: okResult({ variantId: 'v1', quantity: 5 }),
    })
    const store = makeStore({ stockGateway, newIdempotencyKey: () => 'chave-fixa' })
    expect(store.getState().stock.balances).toEqual({})
    await store.dispatch(loadVariantStock({ variantId: 'v1' }))
    expect(stockGateway.calls.getBalance).toHaveLength(1)
    expect(store.getState().stock.balances.v1).toMatchObject({ status: 'ready', quantity: 5 })
    expect(store.dispatch(issueIdempotencyKey())).toBe('chave-fixa')
  })

  it('registra os slices de materiais vazios e usa os gateways injetados', async () => {
    const materialGateway = createFakeMaterialGateway({ list: okResult([material()]) })
    const materialCategoryGateway = createFakeMaterialCategoryGateway({
      list: okResult([materialCategory('mc-1')]),
    })
    const store = makeStore({ materialGateway, materialCategoryGateway })
    expect(store.getState().materials.page.items).toEqual([])
    expect(store.getState().materialCategories.page.items).toEqual([])
    await store.dispatch(loadMaterialPage({ page: 1, status: null }))
    await store.dispatch(loadMaterialCategoryPage({ page: 1 }))
    expect(materialGateway.calls.list).toHaveLength(1)
    expect(materialCategoryGateway.calls.list).toHaveLength(1)
    expect(store.getState().materials.page.items).toEqual([material()])
    expect(store.getState().materialCategories.page.items).toEqual([materialCategory('mc-1')])
  })

  it('registra o slice de equipe vazio e usa o gateway injetado', async () => {
    const teamGateway = createFakeTeamGateway({ list: okTeam([member()]) })
    const store = makeStore({ teamGateway })
    expect(store.getState().team).toEqual(initialTeamState)
    await store.dispatch(loadTeam())
    expect(teamGateway.calls.list).toHaveLength(1)
    expect(store.getState().team.list.items).toEqual([member()])
  })

  it.each([
    ['troca de loja', tenantContextReset({ reason: 'switch' })],
    ['fim da sessão', sessionEnded({ reason: 'logout' })],
  ])('registra o slice da vitrine, com o gateway injetado, e zera na %s', async (_, action) => {
    const storefrontGateway = createFakeStorefrontGateway()
    const store = makeStore({ storefrontGateway })
    expect(store.getState().storefront).toEqual(initialStorefrontState)
    await store.dispatch(loadPublication({ productId: PUBLICATION_ID }))
    expect(store.getState().storefront.publication.data).toEqual(publication())
    store.dispatch(action)
    expect(store.getState().storefront).toEqual(initialStorefrontState)
  })

  it.each([
    ['troca de loja', tenantContextReset({ reason: 'switch' })],
    ['fim da sessão', sessionEnded({ reason: 'logout' })],
  ])('registra o slice do frete, com o gateway injetado, e zera na %s', async (_, action) => {
    const shippingGateway = createFakeShippingGateway()
    const store = makeStore({ shippingGateway })
    expect(store.getState().shipping).toEqual(initialShippingState)
    await store.dispatch(loadShippingSettings())
    expect(store.getState().shipping.settings.data).toEqual(settings())
    store.dispatch(action)
    expect(store.getState().shipping).toEqual(initialShippingState)
  })

  it('gera chaves de idempotência únicas por padrão', () => {
    const store = makeStore()
    const first = store.dispatch(issueIdempotencyKey())
    expect(first).toMatch(/^[0-9a-f-]{36}$/)
    expect(store.dispatch(issueIdempotencyKey())).not.toBe(first)
  })

  it('registers the session and identity slices', () => {
    const state = makeStore().getState()
    expect(state.session.status).toBe('anonymous')
    expect(state.identity.status).toBe('idle')
  })

  it('does not warn about an invalid root reducer', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    makeStore()

    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
  })

  it('passes injected dependencies to thunks as extraArgument', async () => {
    const gateway = minimalGateway()
    const getIdentity = vi.spyOn(gateway, 'getIdentity')
    const store = makeStore({ gateway })

    await store.dispatch(loadIdentity())

    expect(getIdentity).toHaveBeenCalledTimes(1)
    expect(store.getState().identity.identity?.user.email).toBe('pessoa@example.test')
  })

  it('creates fresh dependencies for each store', async () => {
    const first = makeStore({ gateway: minimalGateway() })
    const second = makeStore()
    await first.dispatch(loadIdentity())
    expect(second.getState().identity.identity).toBeNull()
  })

  it('ao receber 401, renova pelo cookie e repete a consulta com o novo token', async () => {
    const calls = stubApi({ refresh: 200 })
    const store = makeStore()

    await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(store.getState().session).toMatchObject({
      status: 'authenticated',
      expiresAt: EXPIRES_AT + 900,
    })
    expect(store.getState().identity.status).toBe('ready')
    expect(calls).toEqual([
      '/api/v1/auth/login',
      '/api/v1/identity Bearer old-token',
      '/api/v1/auth/refresh',
      '/api/v1/identity Bearer new-token',
    ])
  })

  it('ao receber 401 sem renovação possível, encerra a sessão como revogada', async () => {
    stubApi({ refresh: 401 })
    const store = makeStore()

    await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(store.getState().session).toMatchObject({ status: 'anonymous', endReason: 'revoked' })
  })

  it('registra o slice de categorias vazio', () => {
    expect(makeStore().getState().categories.page.items).toEqual([])
  })

  it('usa o gateway de categorias injetado', async () => {
    const categoryGateway = createFakeCategoryGateway({ list: okResult([category('a')]) })
    const store = makeStore({ categoryGateway })
    await store.dispatch(loadCategoryPage({ page: 1 }))
    expect(categoryGateway.calls.list).toHaveLength(1)
    expect(store.getState().categories.page.items).toEqual([category('a')])
  })

  it('sem injeção, o gateway de categorias usa o mesmo token da identidade', async () => {
    const calls = stubApi({ refresh: 200 })
    const store = makeStore()
    await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
    await new Promise((resolve) => setTimeout(resolve, 0))
    calls.length = 0
    await store.dispatch(loadCategoryPage({ page: 1 }))
    expect(calls).toEqual(['/api/v1/admin/catalog/categories Bearer new-token'])
  })

  it.each([
    ['troca de loja', tenantContextReset({ reason: 'switch' })],
    ['fim da sessão', sessionEnded({ reason: 'logout' })],
  ])('%s limpa as categorias', async (_, action) => {
    const categoryGateway = createFakeCategoryGateway({ list: okResult([category('a')]) })
    const store = makeStore({ categoryGateway })
    await store.dispatch(loadCategoryPage({ page: 1 }))
    store.dispatch(action)
    expect(store.getState().categories.page.items).toEqual([])
  })

  it('registra os slices de produtos e variantes vazios', () => {
    const state = makeStore().getState()
    expect(state.products.list.items).toEqual([])
    expect(state.variants.items).toEqual([])
  })

  it('usa os gateways de produto e de variante injetados', async () => {
    const productGateway = createFakeProductGateway({ list: okResult([product()]) })
    const variantGateway = createFakeVariantGateway({ list: okResult([variant()]) })
    const store = makeStore({ productGateway, variantGateway })
    await store.dispatch(loadProductPage({ page: 1, status: null }))
    await store.dispatch(loadVariantPage({ productId: 'p1', page: 1 }))
    expect(productGateway.calls.list).toHaveLength(1)
    expect(variantGateway.calls.list).toHaveLength(1)
    expect(store.getState().products.list.items).toEqual([product()])
    expect(store.getState().variants.items).toEqual([variant()])
  })

  it('sem injeção, os gateways de produto e variante usam o mesmo token da identidade', async () => {
    const calls = stubApi({ refresh: 200 })
    const store = makeStore()
    await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
    await new Promise((resolve) => setTimeout(resolve, 0))
    calls.length = 0
    await store.dispatch(loadProductPage({ page: 1, status: null }))
    await store.dispatch(loadVariantPage({ productId: 'p1', page: 1 }))
    expect(calls).toEqual([
      '/api/v1/admin/catalog/products Bearer new-token',
      '/api/v1/admin/catalog/products/p1/variants Bearer new-token',
    ])
  })

  it.each([
    ['troca de loja', tenantContextReset({ reason: 'switch' })],
    ['fim da sessão', sessionEnded({ reason: 'logout' })],
  ])('%s limpa produtos e variantes', async (_, action) => {
    const productGateway = createFakeProductGateway({ list: okResult([product()]) })
    const variantGateway = createFakeVariantGateway({ list: okResult([variant()]) })
    const store = makeStore({ productGateway, variantGateway })
    await store.dispatch(loadProductPage({ page: 1, status: null }))
    await store.dispatch(loadVariantPage({ productId: 'p1', page: 1 }))
    store.dispatch(action)
    expect(store.getState().products.list.items).toEqual([])
    expect(store.getState().variants.items).toEqual([])
  })

  it('provides the store to client components', () => {
    function StoreConsumer() {
      const store = useAppStore()
      return createElement('p', null, store.getState().session.status)
    }

    const markup = renderToStaticMarkup(
      createElement(StoreProvider, null, createElement(StoreConsumer)),
    )

    expect(markup).toBe('<p>anonymous</p>')
  })
})

const EXPIRES_AT = 4_102_444_800

/** API falsa: o token antigo recebe 401 em /identity; refresh devolve `new-token`. */
function stubApi({ refresh }: { refresh: 200 | 401 }) {
  const calls: string[] = []
  const error = { error: { code: 'unauthenticated', message: 'x' } }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const path = new URL(request.url).pathname
      const auth = request.headers.get('Authorization')
      calls.push(auth ? `${path} ${auth}` : path)
      if (path === '/api/v1/auth/login') {
        return Response.json({
          access_token: 'old-token',
          token_type: 'Bearer',
          expires_at: EXPIRES_AT,
        })
      }
      if (path === '/api/v1/auth/refresh') {
        return refresh === 200
          ? Response.json({
              access_token: 'new-token',
              token_type: 'Bearer',
              expires_at: EXPIRES_AT + 900,
            })
          : Response.json(error, { status: 401 })
      }
      if (
        (path === '/api/v1/admin/catalog/categories' ||
          path === '/api/v1/admin/catalog/products' ||
          path === '/api/v1/admin/catalog/products/p1/variants') &&
        auth === 'Bearer new-token'
      ) {
        return Response.json([])
      }
      if (path === '/api/v1/identity' && auth === 'Bearer new-token') {
        return Response.json({
          id: 'u',
          email: 'e@x.test',
          memberships: [],
          active_tenant_id: null,
        })
      }
      return Response.json(error, { status: 401 })
    }),
  )
  return calls
}
