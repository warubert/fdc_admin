// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import {
  createFakeMaterialGateway,
  failResult,
  MATERIAL_ID,
  materialDetails,
  okResult,
} from '../../materials/application/testing/fakeMaterialGateway'
import {
  resetNavigation,
  type MaterialsNavigation,
} from '../../materials/ui/testing/renderMaterials'
import type { Result } from '../application/ports'
import {
  createFakeMaterialStockGateway,
  materialMovement,
} from '../application/testing/fakeMaterialStockGateway'
import type { MaterialBalance } from '../domain/materialStock'
import { renderMaterialStockScreen, STOCK_READ, withCm } from './testing/renderMaterialStock'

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

beforeEach(() =>
  resetNavigation(navigation, {
    materialId: MATERIAL_ID,
    path: `/materiais/${MATERIAL_ID}/estoque`,
  }),
)
afterEach(cleanup)

const stockGateway = () =>
  createFakeMaterialStockGateway({
    getBalance: (materialId) => okResult({ materialId, quantity: '12.5', unit: 'm' as const }),
    listMovements: okResult([
      materialMovement({ id: 'm1', quantityDelta: '10', inputQuantity: '10', balanceAfter: '10' }),
      materialMovement({
        id: 'm2',
        inputQuantity: '250',
        inputUnit: 'cm',
        quantityDelta: '2.5',
        reason: 'purchase_receipt',
        balanceAfter: '12.5',
      }),
    ]),
  })

describe('MaterialStockScreen — saldo e histórico', () => {
  it('mostra o cabeçalho, o saldo e a primeira página do histórico', async () => {
    const gateway = stockGateway()
    await renderMaterialStockScreen({ materialStockGateway: gateway })
    expect(await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })).toBeTruthy()
    expect(screen.getByText('Estoque')).toBeTruthy()
    expect(screen.getByText('Tecidos')).toBeTruthy()
    expect(screen.getByText('Unidade-base: Metro (m)')).toBeTruthy()
    expect(screen.getByText('Ativo')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar ao material' }).getAttribute('href')).toBe(
      `/materiais/${MATERIAL_ID}`,
    )
    await waitFor(() =>
      expect(
        within(screen.getByText('Saldo atual').parentElement!).getByText('12,5 m'),
      ).toBeTruthy(),
    )
    await screen.findByText('Recebimento de compra')
    expect(screen.getAllByRole('row')).toHaveLength(3)
    expect(screen.getByText('= +2,5 m')).toBeTruthy()
    expect(gateway.calls.getBalance.map((call) => call.materialId)).toEqual([MATERIAL_ID])
    expect(gateway.calls.listMovements.map((call) => call.page)).toEqual([{ limit: 25, offset: 0 }])
  })

  it('material inativo aparece como "Inativo"', async () => {
    await renderMaterialStockScreen({
      materialStockGateway: stockGateway(),
      materialGateway: createFakeMaterialGateway({
        get: okResult(materialDetails({ status: 'inactive' })),
      }),
    })
    expect(await screen.findByText('Inativo')).toBeTruthy()
  })

  it('mostra carregamento do saldo e depois o valor', async () => {
    const balance = deferred<Result<MaterialBalance>>()
    await renderMaterialStockScreen({
      materialStockGateway: createFakeMaterialStockGateway({ getBalance: () => balance.promise }),
    })
    expect(await screen.findByText('Carregando saldo…')).toBeTruthy()
    balance.resolve(okResult({ materialId: MATERIAL_ID, quantity: '0', unit: 'm' }))
    expect(await screen.findByText('0 m')).toBeTruthy()
  })

  it('falha do saldo mostra aviso e a nova tentativa recarrega só o saldo', async () => {
    let fail = true
    const gateway = createFakeMaterialStockGateway({
      getBalance: (materialId) =>
        fail ? failResult('network') : okResult({ materialId, quantity: '7', unit: 'm' as const }),
    })
    const { user } = await renderMaterialStockScreen({ materialStockGateway: gateway })
    expect(await screen.findByText('Saldo indisponível.')).toBeTruthy()
    const movementCalls = gateway.calls.listMovements.length
    fail = false
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('7 m')).toBeTruthy()
    expect(gateway.calls.listMovements).toHaveLength(movementCalls)
    expect(gateway.calls.getBalance).toHaveLength(2)
  })

  it('falha do histórico com nova tentativa só do histórico e paginação por "Mais antigos"', async () => {
    const full = Array.from({ length: 25 }, (_, index) => materialMovement({ id: `x${index}` }))
    const gateway = createFakeMaterialStockGateway({
      getBalance: okResult({ materialId: MATERIAL_ID, quantity: '1', unit: 'm' as const }),
      listMovements: (_id, page) => okResult(page.offset === 0 ? full : []),
    })
    const { user } = await renderMaterialStockScreen({ materialStockGateway: gateway })
    await user.click(await screen.findByRole('button', { name: /Mais antigos/ }))
    expect(await screen.findByText('Não há movimentos mais antigos.')).toBeTruthy()
    expect(gateway.calls.listMovements.map((call) => call.page)).toEqual([
      { limit: 25, offset: 0 },
      { limit: 25, offset: 25 },
    ])
    expect(gateway.calls.getBalance).toHaveLength(1)
  })

  it('recarregar a página pelo endereço mostra o mesmo material', async () => {
    const { unmount } = await renderMaterialStockScreen({ materialStockGateway: stockGateway() })
    expect(await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })).toBeTruthy()
    unmount()
    await renderMaterialStockScreen({ materialStockGateway: stockGateway() })
    expect(await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })).toBeTruthy()
  })

  it('carregando o material mostra "Carregando…" com role status', async () => {
    const pending = deferred<Result<ReturnType<typeof withCm>>>()
    await renderMaterialStockScreen({
      materialGateway: createFakeMaterialGateway({ get: () => pending.promise }),
    })
    expect(screen.getAllByRole('status').some((node) => node.textContent === 'Carregando…')).toBe(
      true,
    )
  })

  it('falha do material mostra a mensagem e "Tentar novamente"', async () => {
    let fail = true
    const { user } = await renderMaterialStockScreen({
      materialStockGateway: stockGateway(),
      materialGateway: createFakeMaterialGateway({
        get: () => (fail ? failResult('network') : okResult(withCm())),
      }),
    })
    expect((await screen.findByRole('alert')).textContent).toMatch(/Não foi possível/)
    fail = false
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })).toBeTruthy()
  })
})

describe('MaterialStockScreen — material indisponível', () => {
  it('id inválido não consulta nada', async () => {
    resetNavigation(navigation, { materialId: 'nao-e-uuid' })
    const gateway = stockGateway()
    const materialGateway = createFakeMaterialGateway()
    await renderMaterialStockScreen({ materialStockGateway: gateway, materialGateway })
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Este material não está disponível.' }),
    ).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar aos materiais' }).getAttribute('href')).toBe(
      '/materiais',
    )
    expect(materialGateway.calls.get).toHaveLength(0)
    expect(gateway.calls.getBalance).toHaveLength(0)
    expect(gateway.calls.listMovements).toHaveLength(0)
  })

  it('404 mostra a indisponibilidade', async () => {
    await renderMaterialStockScreen({
      materialStockGateway: createFakeMaterialStockGateway({
        getBalance: failResult('not_found'),
        listMovements: failResult('not_found'),
      }),
      materialGateway: createFakeMaterialGateway({ get: failResult('not_found') }),
    })
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Este material não está disponível.' }),
    ).toBeTruthy()
  })
})

describe('MaterialStockScreen — permissões básicas', () => {
  it('permissões de leitura exibem a página sem a ação de registrar', async () => {
    await renderMaterialStockScreen({
      permissions: STOCK_READ,
      materialStockGateway: stockGateway(),
    })
    await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })
    expect(screen.queryByRole('button', { name: 'Registrar movimento' })).toBeNull()
  })
})
