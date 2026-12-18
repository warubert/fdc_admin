// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeIdentityGateway,
  fail,
  FAR_FUTURE,
  ok,
  RENEWED_TOKEN,
} from '../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../identity/application/thunks'
import { UnsavedChangesProvider } from '../../identity/ui/UnsavedChanges'
import { renderWithStore } from '../../test/renderWithStore'
import { PRODUCT_ID } from '../application/testing/fakeProductGateway'
import { ProductDetailScreen } from './ProductDetailScreen'
import { activeIdentity, resetNavigation, type ProductsNavigation } from './testing/renderProducts'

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

const PRODUCT = `/api/v1/admin/catalog/products/${PRODUCT_ID}`
const VARIANTS = `${PRODUCT}/variants`
const PRICE = '/api/v1/admin/catalog/variants/v-1/price'
const variantDto = {
  id: 'v-1',
  product_id: PRODUCT_ID,
  sku: 'CAM-UNICA',
  options: [],
  status: 'active',
}
const SESSION_MESSAGE = 'Não foi possível confirmar sua sessão. Envie novamente.'
const productDto = {
  id: PRODUCT_ID,
  name: 'Camiseta básica',
  slug: 'camiseta-basica',
  status: 'draft',
  variant_count: 0,
}
const unauthorized = () =>
  Response.json({ error: { code: 'unauthenticated', message: 'x' } }, { status: 401 })

/**
 * API de produtos no nível do `fetch` (gateways HTTP reais). Mutações sempre recebem `401`;
 * consultas recebem `401` com o token do login quando `queryWithLoginToken` for `'401'`.
 */
function stubCatalog({
  queryWithLoginToken = 'ok' as 'ok' | '401',
  withVariant = false,
  mutationStatus = 401,
  priceQuery = '404' as '404' | '401',
} = {}) {
  const calls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const path = new URL(request.url).pathname
      const token =
        request.headers.get('Authorization') === `Bearer ${RENEWED_TOKEN}` ? 'renewed' : 'login'
      calls.push(`${request.method} ${path} ${token}`)
      if (request.method !== 'GET') {
        return mutationStatus === 401
          ? unauthorized()
          : Response.json({ error: { code: 'forbidden', message: 'x' } }, { status: 403 })
      }
      if (token === 'login' && queryWithLoginToken === '401') return unauthorized()
      if (path === PRODUCT) return Response.json(productDto)
      if (path === VARIANTS) return Response.json(withVariant ? [variantDto] : [])
      if (path === PRICE) {
        return priceQuery === '401' ? unauthorized() : new Response(null, { status: 404 })
      }
      return new Response(null, { status: 404 })
    }),
  )
  return calls
}

async function setup({ refresh }: { refresh: 'ok' | 'refused' }) {
  const gateway = createFakeIdentityGateway({ getIdentity: ok(activeIdentity()) })
  gateway.respond(
    'refresh',
    refresh === 'ok'
      ? ok({ accessToken: RENEWED_TOKEN, expiresAt: FAR_FUTURE })
      : fail({ kind: 'unauthorized' }),
  )
  const rendered = renderWithStore(
    <UnsavedChangesProvider>
      <ProductDetailScreen />
    </UnsavedChangesProvider>,
    { deps: { gateway } },
  )
  await act(() => rendered.store.dispatch(login({ email: 'a@b.c', password: 'x' })))
  return { ...rendered, gateway }
}

async function submitNewVariant(user: Awaited<ReturnType<typeof setup>>['user']) {
  await screen.findByText('Nenhuma variante cadastrada.')
  await user.click(screen.getByRole('button', { name: 'Nova variante' }))
  await user.type(screen.getByRole('textbox', { name: /SKU/ }), 'cam-unica')
  await user.click(screen.getByRole('button', { name: 'Criar variante' }))
}

beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID }))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('ProductDetailScreen — sessão', () => {
  it('401 numa consulta com renovação aceita repete a consulta uma vez', async () => {
    const calls = stubCatalog({ queryWithLoginToken: '401' })
    const { gateway } = await setup({ refresh: 'ok' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Camiseta básica' })).toBeTruthy()
    expect(await screen.findByText('Nenhuma variante cadastrada.')).toBeTruthy()
    expect(gateway.calls.refresh).toBeGreaterThanOrEqual(1)
    const productGets = calls.filter((call) => call.startsWith(`GET ${PRODUCT} `))
    expect(productGets.filter((call) => call.endsWith('login')).length).toBeLessThanOrEqual(1)
    expect(productGets.filter((call) => call.endsWith('renewed')).length).toBeGreaterThanOrEqual(1)
  })

  it('401 numa mutação com renovação aceita mantém o diálogo e não repete o envio', async () => {
    const calls = stubCatalog()
    const { user, gateway } = await setup({ refresh: 'ok' })
    await submitNewVariant(user)

    expect(await screen.findByText(SESSION_MESSAGE)).toBeTruthy()
    expect((screen.getByRole('textbox', { name: /SKU/ }) as HTMLInputElement).value).toBe(
      'cam-unica',
    )
    expect(calls.filter((call) => call.startsWith('POST'))).toEqual([`POST ${VARIANTS} login`])
    expect(gateway.calls.refresh).toBe(1)
  })

  it('renovação recusada encerra a sessão, limpa os dados e não pede reenvio', async () => {
    const calls = stubCatalog()
    const { user, store } = await setup({ refresh: 'refused' })
    await submitNewVariant(user)

    await waitFor(() => expect(store.getState().session.status).toBe('anonymous'))
    expect(store.getState().products.current.product).toBeNull()
    expect(store.getState().variants.items).toEqual([])
    expect(screen.queryByText(SESSION_MESSAGE)).toBeNull()
    expect(calls.filter((call) => call.startsWith('POST'))).toHaveLength(1)
  })
})

async function submitPrice(user: Awaited<ReturnType<typeof setup>>['user'], text = '129,90') {
  await user.click(await screen.findByRole('button', { name: 'Definir preço de CAM-UNICA' }))
  await user.type(screen.getByRole('textbox', { name: 'Preço (R$)' }), text)
  await user.click(screen.getByRole('button', { name: 'Salvar preço' }))
}

describe('ProductDetailScreen — sessão e permissão no preço', () => {
  it('403 ao salvar avisa, mantém o valor digitado e não repete o envio', async () => {
    const calls = stubCatalog({ withVariant: true, mutationStatus: 403 })
    const { user } = await setup({ refresh: 'ok' })
    await submitPrice(user)

    expect(await screen.findByText('Você não tem permissão para esta ação.')).toBeTruthy()
    expect((screen.getByRole('textbox', { name: 'Preço (R$)' }) as HTMLInputElement).value).toBe(
      '129,90',
    )
    expect(calls.filter((call) => call.startsWith('PUT'))).toEqual([`PUT ${PRICE} login`])
  })

  it('401 ao salvar com renovação aceita mantém o diálogo e não repete a gravação', async () => {
    const calls = stubCatalog({ withVariant: true })
    const { user, gateway } = await setup({ refresh: 'ok' })
    await submitPrice(user)

    expect(await screen.findByText(SESSION_MESSAGE)).toBeTruthy()
    expect((screen.getByRole('textbox', { name: 'Preço (R$)' }) as HTMLInputElement).value).toBe(
      '129,90',
    )
    expect(calls.filter((call) => call.startsWith('PUT'))).toEqual([`PUT ${PRICE} login`])
    expect(gateway.calls.refresh).toBe(1)
  })

  it('401 ao salvar com renovação recusada leva ao login e não repete a gravação', async () => {
    const calls = stubCatalog({ withVariant: true })
    const { user, store } = await setup({ refresh: 'refused' })
    await submitPrice(user)

    await waitFor(() => expect(store.getState().session.status).toBe('anonymous'))
    expect(store.getState().prices.entries).toEqual({})
    expect(screen.queryByText(SESSION_MESSAGE)).toBeNull()
    expect(calls.filter((call) => call.startsWith('PUT'))).toHaveLength(1)
  })

  it('401 na consulta de preço com renovação recusada encerra a sessão e limpa os preços', async () => {
    stubCatalog({ withVariant: true, priceQuery: '401' })
    const { store } = await setup({ refresh: 'refused' })

    await waitFor(() => expect(store.getState().session.status).toBe('anonymous'))
    expect(store.getState().prices.entries).toEqual({})
  })

  it('401 na consulta de preço com renovação aceita repete a consulta uma vez', async () => {
    const calls = stubCatalog({ withVariant: true, priceQuery: '401' })
    const { gateway } = await setup({ refresh: 'ok' })
    await screen.findByText('CAM-UNICA')
    await waitFor(() => expect(calls.some((call) => call === `GET ${PRICE} renewed`)).toBe(true))
    expect(gateway.calls.refresh).toBeGreaterThanOrEqual(1)
    expect(calls.filter((call) => call === `GET ${PRICE} login`).length).toBeLessThanOrEqual(1)
  })
})
