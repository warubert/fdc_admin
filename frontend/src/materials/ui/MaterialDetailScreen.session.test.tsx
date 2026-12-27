// @vitest-environment jsdom
import { act, cleanup, screen, within } from '@testing-library/react'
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
import { MATERIAL_ID } from '../application/testing/fakeMaterialGateway'
import { MaterialDetailScreen } from './MaterialDetailScreen'
import {
  activeIdentity,
  resetNavigation,
  type MaterialsNavigation,
} from './testing/renderMaterials'

const navigation = vi.hoisted((): MaterialsNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/materiais',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

const MATERIAL = `/api/v1/admin/materials/${MATERIAL_ID}`
const SESSION_MESSAGE = 'Não foi possível confirmar sua sessão. Envie novamente.'
const materialDto = {
  id: MATERIAL_ID,
  name: 'Tecido algodão',
  category_id: 'cat-1',
  category_name: 'Tecidos',
  base_unit: 'm',
  status: 'active',
  unit_cost: null,
  unit_cost_updated_at: null,
  photo: null,
}
const detailsDto = {
  material: materialDto,
  conversions: [{ unit_code: 'm', base_unit: 'm', factor_to_base: '1.000000' }],
}
const unauthorized = () =>
  Response.json({ error: { code: 'unauthenticated', message: 'x' } }, { status: 401 })

/** API de materiais no nível do `fetch` (gateways HTTP reais). Mutações recebem `401`. */
function stubApi({ queryWithLoginToken = 'ok' as 'ok' | '401' } = {}) {
  const calls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const path = new URL(request.url).pathname
      const token =
        request.headers.get('Authorization') === `Bearer ${RENEWED_TOKEN}` ? 'renewed' : 'login'
      calls.push(`${request.method} ${path} ${token}`)
      if (request.method !== 'GET') return unauthorized()
      if (token === 'login' && queryWithLoginToken === '401') return unauthorized()
      if (path === MATERIAL) return Response.json(detailsDto)
      if (path === '/api/v1/admin/materials/units') {
        return Response.json([
          { code: 'm', name: 'Meter', dimension: 'length', factor_to_reference: '1' },
        ])
      }
      if (path === '/api/v1/admin/materials/categories') {
        return Response.json([{ id: 'cat-1', name: 'Tecidos' }])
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
      <MaterialDetailScreen />
    </UnsavedChangesProvider>,
    { deps: { gateway } },
  )
  await act(() => rendered.store.dispatch(login({ email: 'a@b.c', password: 'x' })))
  return { ...rendered, gateway }
}

beforeEach(() => resetNavigation(navigation, { materialId: MATERIAL_ID }))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MaterialDetailScreen — sessão', () => {
  it('401 numa consulta com renovação aceita repete a consulta uma vez', async () => {
    const calls = stubApi({ queryWithLoginToken: '401' })
    const { gateway } = await setup({ refresh: 'ok' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })).toBeTruthy()
    expect(gateway.calls.refresh).toBeGreaterThanOrEqual(1)
    const gets = calls.filter((call) => call.startsWith(`GET ${MATERIAL} `))
    expect(gets.filter((call) => call.endsWith('renewed')).length).toBeGreaterThanOrEqual(1)
  })

  it('401 numa mutação mantém o diálogo e não repete o envio', async () => {
    const calls = stubApi()
    const { user } = await setup({ refresh: 'ok' })
    await user.click(await screen.findByRole('button', { name: 'Inativar' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Inativar' }))
    expect(await screen.findByText(SESSION_MESSAGE)).toBeTruthy()
    expect(calls.filter((call) => call.startsWith('PUT'))).toEqual([`PUT ${MATERIAL}/status login`])
  })

  it('renovação recusada encerra a sessão sem mensagem no diálogo', async () => {
    stubApi()
    const { user, store } = await setup({ refresh: 'refused' })
    await user.click(await screen.findByRole('button', { name: 'Inativar' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Inativar' }))
    await vi.waitFor(() => expect(store.getState().session.status).not.toBe('authenticated'))
    expect(screen.queryByText(SESSION_MESSAGE)).toBeNull()
  })

  it('formulário alterado pede confirmação ao fechar', async () => {
    stubApi()
    const { user } = await setup({ refresh: 'ok' })
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar material' })
    await user.type(within(dialog).getByLabelText(/^Nome/), ' mais')
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Continuar editando' }))
    expect(screen.getByRole('dialog', { name: 'Editar material' })).toBeTruthy()
  })
})
