// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failResult, okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { sessionEnded } from '../../identity/state/events'
import { MATERIAL_ID } from '../../materials/application/testing/fakeMaterialGateway'
import {
  resetNavigation,
  type MaterialsNavigation,
} from '../../materials/ui/testing/renderMaterials'
import {
  createFakeMaterialStockGateway,
  materialMovement,
} from '../application/testing/fakeMaterialStockGateway'
import { initialMaterialStockState } from '../state/materialStockSlice'
import { renderMaterialStockScreen, STOCK_ADJUST } from './testing/renderMaterialStock'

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

beforeEach(() => resetNavigation(navigation, { materialId: MATERIAL_ID }))
afterEach(cleanup)

const base = (record?: ReturnType<typeof failResult> | (() => ReturnType<typeof failResult>)) =>
  createFakeMaterialStockGateway({
    getBalance: okResult({ materialId: MATERIAL_ID, quantity: '5', unit: 'm' as const }),
    listMovements: okResult([materialMovement()]),
    ...(record ? { record } : {}),
  })

async function submit(user: Awaited<ReturnType<typeof renderMaterialStockScreen>>['user']) {
  await user.click(await screen.findByRole('button', { name: 'Registrar movimento' }))
  await user.type(screen.getByRole('textbox', { name: 'Quantidade' }), '3')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Motivo' }), 'opening_stock')
  await user.click(screen.getByRole('button', { name: 'Registrar' }))
}

describe('MaterialStockScreen — sessão', () => {
  it('sessionEnded limpa o slice de estoque', async () => {
    const { store } = await renderMaterialStockScreen({
      materialStockGateway: base(),
      permissions: STOCK_ADJUST,
    })
    await screen.findByRole('button', { name: 'Registrar movimento' })
    expect(store.getState().materialStock.materialId).toBe(MATERIAL_ID)
    store.dispatch(sessionEnded({ reason: 'expired' }))
    expect(store.getState().materialStock).toEqual(initialMaterialStockState)
  })

  it('401 com renovação recusada encerra a sessão, sem mensagem e sem repetir o POST', async () => {
    let end = () => {}
    const stock = base(() => {
      end()
      return failResult('unauthorized')
    })
    const { user, store } = await renderMaterialStockScreen({
      materialStockGateway: stock,
      permissions: STOCK_ADJUST,
    })
    end = () => store.dispatch(sessionEnded({ reason: 'expired' }))
    await submit(user)
    await waitFor(() => expect(store.getState().session.status).toBe('anonymous'))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(stock.calls.record).toHaveLength(1)
    expect(store.getState().materialStock).toEqual(initialMaterialStockState)
  })

  it('401 com a sessão ativa pede para enviar de novo, com os mesmos dados e sem repetir', async () => {
    const stock = base(failResult('unauthorized'))
    const { user } = await renderMaterialStockScreen({
      materialStockGateway: stock,
      permissions: STOCK_ADJUST,
    })
    await submit(user)
    expect(
      await screen.findByText('Não foi possível confirmar sua sessão. Envie novamente.'),
    ).toBeTruthy()
    expect((screen.getByRole('textbox', { name: 'Quantidade' }) as HTMLInputElement).value).toBe(
      '3',
    )
    expect(stock.calls.record).toHaveLength(1)
  })
})
