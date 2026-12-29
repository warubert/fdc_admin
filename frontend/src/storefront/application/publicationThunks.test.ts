import { describe, expect, it, vi } from 'vitest'
import {
  buildIdentity,
  createFakeIdentityGateway,
  deferred,
  membership,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../identity/application/thunks'
import { tenantContextReset } from '../../identity/state/events'
import { makeStore, type AppDispatch } from '../../store/store'
import type { Result } from './ports'
import {
  loadPublication,
  loadPublishedProducts,
  publishProduct,
  unpublishProduct,
} from './publicationThunks'
import {
  createFakeStorefrontGateway,
  PRODUCT_ID,
  publication,
  publishedProduct,
  publishedPublication,
  storefrontFail,
  storefrontOk,
  type FakeStorefrontGateway,
} from './testing/fakeStorefrontGateway'

const identity = () =>
  buildIdentity({
    activeTenantId: 'tenant-a',
    memberships: [membership({ permissions: ['storefront.content.read'] })],
  })

async function setup(storefrontGateway: FakeStorefrontGateway = createFakeStorefrontGateway()) {
  const gateway = createFakeIdentityGateway({ getIdentity: ok(identity()) })
  const store = makeStore({ gateway, storefrontGateway })
  await store.dispatch(login({ email: 'a@b.c', password: 'x' }))
  await new Promise((resolve) => setTimeout(resolve, 0))
  return { store, gateway, storefrontGateway }
}

const cases = [
  ['loadPublication', 'getPublication', () => loadPublication({ productId: PRODUCT_ID })],
  ['publishProduct', 'publish', () => publishProduct({ productId: PRODUCT_ID })],
  ['unpublishProduct', 'unpublish', () => unpublishProduct({ productId: PRODUCT_ID })],
  ['loadPublishedProducts', 'listPublished', () => loadPublishedProducts({ page: 1 })],
] as const

/** União de thunks num despacho só: o tipo comum é o que os casos inspecionam. */
const dispatchCase = (dispatch: AppDispatch, thunk: (typeof cases)[number][2]) =>
  dispatch(thunk() as ReturnType<typeof loadPublication>)

describe('thunks da vitrine', () => {
  it('resolvem com o valor da porta', async () => {
    const page = { items: [publishedProduct()], total: 1 }
    const storefrontGateway = createFakeStorefrontGateway({ listPublished: storefrontOk(page) })
    const { store } = await setup(storefrontGateway)
    const load = await store.dispatch(loadPublication({ productId: PRODUCT_ID }))
    expect(load.payload).toEqual(publication())
    const published = await store.dispatch(publishProduct({ productId: PRODUCT_ID }))
    expect(published.payload).toEqual(publishedPublication())
    const removed = await store.dispatch(unpublishProduct({ productId: PRODUCT_ID }))
    expect(removed.payload).toEqual(publication())
    expect((await store.dispatch(loadPublishedProducts({ page: 1 }))).payload).toEqual(page)
    expect(storefrontGateway.calls.publish).toEqual([PRODUCT_ID])
    expect(storefrontGateway.calls.unpublish).toEqual([PRODUCT_ID])
  })

  it('a página 1-based vira limit 25 e offset', async () => {
    const { store, storefrontGateway } = await setup()
    await store.dispatch(loadPublishedProducts({ page: 3 }))
    expect(storefrontGateway.calls.listPublished[0]).toMatchObject({ limit: 25, offset: 50 })
  })

  it('as consultas usam o sinal do escopo de requisições', async () => {
    const { store, storefrontGateway } = await setup()
    await store.dispatch(loadPublication({ productId: PRODUCT_ID }))
    await store.dispatch(loadPublishedProducts({ page: 1 }))
    expect(storefrontGateway.calls.getPublication[0].signal).toBeInstanceOf(AbortSignal)
    expect(storefrontGateway.calls.listPublished[0].signal).toBeInstanceOf(AbortSignal)
  })

  it.each(cases)('%s rejeita com o erro da porta', async (_, method, thunk) => {
    const storefrontGateway = createFakeStorefrontGateway()
    storefrontGateway.respond(method, storefrontFail('conflict', 'invalid_transition'))
    const { store } = await setup(storefrontGateway)
    const action = await dispatchCase(store.dispatch, thunk)
    expect(action.payload).toEqual({ kind: 'conflict', reason: 'invalid_transition' })
    expect(action.meta).toMatchObject({ discarded: false })
  })

  it.each(cases)('%s descarta a resposta após a troca de loja', async (_, method, thunk) => {
    const pending = deferred<Result<never>>()
    const storefrontGateway = createFakeStorefrontGateway()
    storefrontGateway.respond(method, () => pending.promise)
    const { store } = await setup(storefrontGateway)
    const running = dispatchCase(store.dispatch, thunk)
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    pending.resolve(storefrontFail('unavailable'))
    expect((await running).meta).toMatchObject({ discarded: true })
  })

  it.each(cases)('%s recarrega as permissões em 403', async (_, method, thunk) => {
    const storefrontGateway = createFakeStorefrontGateway()
    storefrontGateway.respond(method, storefrontFail('forbidden'))
    const { store, gateway } = await setup(storefrontGateway)
    const before = gateway.calls.getIdentity.length
    await dispatchCase(store.dispatch, thunk)
    await vi.waitFor(() => expect(gateway.calls.getIdentity.length).toBeGreaterThan(before))
  })
})
