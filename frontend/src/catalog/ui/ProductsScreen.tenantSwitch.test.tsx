// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred, ok } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result as IdentityResult } from '../../identity/application/ports'
import type { Identity } from '../../identity/domain/types'
import type { Result } from '../application/ports'
import {
  createFakeProductGateway,
  okResult,
  product,
} from '../application/testing/fakeProductGateway'
import type { Product } from '../domain/product'
import { ProductsScreen } from './ProductsScreen'
import { renderWithTwoStores, switchToBeta, twoStores } from './testing/twoStores'

/** Navegação simulada: `router.replace`/`push` alteram os parâmetros e notificam a tela. */
const navigation = vi.hoisted(() => {
  const listeners = new Set<() => void>()
  const state = {
    params: new URLSearchParams(),
    listeners,
    set(url: string) {
      state.params = new URL(url, 'http://localhost').searchParams
      listeners.forEach((listener) => listener())
    },
    router: {
      push: vi.fn((url: string) => state.set(url)),
      replace: vi.fn((url: string) => state.set(url)),
    },
  }
  return state
})
vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react')
  const subscribe = (listener: () => void) => {
    navigation.listeners.add(listener)
    return () => navigation.listeners.delete(listener)
  }
  return {
    useRouter: () => navigation.router,
    useSearchParams: () => useSyncExternalStore(subscribe, () => navigation.params),
    useParams: () => ({}),
    usePathname: () => '/produtos',
  }
})

beforeEach(() => {
  navigation.params = new URLSearchParams()
  navigation.router.push.mockClear()
  navigation.router.replace.mockClear()
})
afterEach(cleanup)

const alfa = product({ id: 'alfa-1', name: 'Alfa 1' })
const beta = product({ id: 'beta-1', name: 'Beta 1' })

async function setup(list: Parameters<typeof createFakeProductGateway>[0] = {}) {
  const productGateway = createFakeProductGateway(list)
  const rendered = await renderWithTwoStores(<ProductsScreen />, { productGateway })
  await screen.findByRole('heading', { level: 1, name: 'Produtos' })
  return rendered
}

describe('ProductsScreen — troca de loja', () => {
  it('quem chega à lista descarta o sinal de volta à lista (PB-001 da etapa 15)', async () => {
    // A seleção da loja no login emite a troca e marca o "voltar à lista". Quem já está na lista
    // cumpriu esse retorno; sem descartar o sinal aqui, o primeiro produto aberto depois voltava
    // à lista (roteiro manual da etapa 15).
    const { user, store, productGateway } = await setup({ list: okResult([alfa]) })
    productGateway.respond('list', okResult([beta]))
    await switchToBeta(user)
    expect(await screen.findByRole('link', { name: 'Beta 1' })).toBeTruthy()
    await waitFor(() => expect(store.getState().products.listRequired).toBe(false))
  })

  it('resposta atrasada da loja anterior não aparece', async () => {
    const pendingAlfa = deferred<Result<Product[]>>()
    const { user, store, productGateway } = await setup({ list: () => pendingAlfa.promise })
    await screen.findByText('Carregando produtos…')

    productGateway.respond('list', okResult([beta]))
    await switchToBeta(user)
    expect(await screen.findByRole('link', { name: 'Beta 1' })).toBeTruthy()

    await act(async () => pendingAlfa.resolve(okResult([alfa])))
    expect(screen.queryByText('Alfa 1')).toBeNull()
    expect(store.getState().products.list.items.map((item) => item.id)).toEqual(['beta-1'])
  })

  it('na página 2 com filtro, a troca volta à página 1 sem filtro', async () => {
    navigation.params = new URLSearchParams('pagina=2&estado=ativo')
    const { user, store, productGateway } = await setup({ list: okResult([]) })
    await screen.findByText('Não há mais produtos.')
    const before = productGateway.calls.list.length

    productGateway.respond('list', okResult([beta]))
    await switchToBeta(user)
    await screen.findByRole('link', { name: 'Beta 1' })

    expect(navigation.router.replace).toHaveBeenCalledWith('/produtos')
    expect(store.getState().products.list.firstPageRequired).toBe(false)
    const calls = productGateway.calls.list.slice(before)
    expect(calls.every((call) => call.offset === 0 && call.status === null)).toBe(true)
  })

  it('formulário com alterações pede confirmação e, confirmado, é descartado sem envio', async () => {
    const { user, productGateway } = await setup({ list: okResult([alfa]) })
    await screen.findByRole('link', { name: 'Alfa 1' })
    await user.click(screen.getByRole('button', { name: 'Novo produto' }))
    await user.type(screen.getByRole('textbox', { name: /Nome/ }), 'Rascunho da Alfa')

    productGateway.respond('list', okResult([beta]))
    await switchToBeta(user)
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))

    await screen.findByRole('link', { name: 'Beta 1' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByDisplayValue('Rascunho da Alfa')).toBeNull()
    expect(productGateway.calls.create).toHaveLength(0)
  })

  it('bloqueia as operações durante a troca', async () => {
    const { user, gateway } = await setup({ list: okResult([alfa]) })
    await screen.findByRole('link', { name: 'Alfa 1' })
    const pending = deferred<IdentityResult<Identity>>()
    gateway.respond('selectTenant', () => pending.promise)

    await switchToBeta(user)
    const title = () => screen.getByRole('heading', { level: 1, name: 'Produtos' })
    expect(title().closest('[inert]')).not.toBeNull()
    await act(async () => pending.resolve(ok(twoStores('tenant-b'))))
    await waitFor(() => expect(title().closest('[inert]')).toBeNull())
  })
})
