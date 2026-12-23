// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeValuationGateway,
  itemValuation,
  MATERIAL_ID,
  okResult,
  uncostedItem,
} from '../application/testing/fakeValuationGateway'
import { ItemValuationSection } from './ItemValuationSection'
import {
  READ,
  renderValuation,
  resetNavigation,
  WRITE,
  type ValuationNavigation,
} from './testing/renderValuation'

const navigation = vi.hoisted((): ValuationNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

const section = () => <ItemValuationSection itemKind="material" itemId={MATERIAL_ID} />
const opening = () => screen.queryByRole('button', { name: 'Valorizar saldo' })
const revalue = () => screen.queryByRole('button', { name: 'Reavaliar' })

describe('ItemValuationSection — ações', () => {
  it('sem custo e com saldo: só "Valorizar saldo"', async () => {
    await renderValuation(section(), {
      permissions: WRITE,
      valuationGateway: createFakeValuationGateway({ getItemValuation: okResult(uncostedItem()) }),
    })
    expect(await screen.findByRole('button', { name: 'Valorizar saldo' })).toBeTruthy()
    expect(revalue()).toBeNull()
  })

  it('com custo e com saldo: só "Reavaliar"', async () => {
    await renderValuation(section(), { permissions: WRITE })
    expect(await screen.findByRole('button', { name: 'Reavaliar' })).toBeTruthy()
    expect(opening()).toBeNull()
  })

  it('sem saldo: nenhuma ação', async () => {
    await renderValuation(section(), {
      permissions: WRITE,
      valuationGateway: createFakeValuationGateway({
        getItemValuation: okResult(uncostedItem({ quantity: '0' })),
      }),
    })
    await screen.findByText('Sem custo')
    expect(opening()).toBeNull()
    expect(revalue()).toBeNull()
  })

  it('sem inventory.stock.adjust (auditor): leitura sem ações', async () => {
    await renderValuation(section(), { permissions: READ })
    await screen.findByText('R$ 31,25')
    expect(opening()).toBeNull()
    expect(revalue()).toBeNull()
  })

  it('valorizar saldo: abre o diálogo, avisa o sucesso e reconsulta', async () => {
    const gw = createFakeValuationGateway({ getItemValuation: okResult(uncostedItem()) })
    const { user } = await renderValuation(section(), { permissions: WRITE, valuationGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Valorizar saldo' }))
    await user.type(await screen.findByRole('textbox', { name: /^Custo unitário/ }), '2,5')
    await screen.findByRole('combobox', { name: 'Unidade' })
    gw.respond('getItemValuation', okResult(itemValuation()))
    await user.click(screen.getByRole('button', { name: 'Valorizar' }))
    expect(await screen.findByText('Saldo valorizado.')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(gw.calls.getItemValuation).toHaveLength(2))
    expect(gw.calls.listValuationEntries).toHaveLength(2)
    expect(await screen.findByText('R$ 31,25')).toBeTruthy()
    expect(opening()).toBeNull()
  })

  it('reavaliar: informa a diferença do servidor e reconsulta', async () => {
    const gw = createFakeValuationGateway()
    const { user } = await renderValuation(section(), { permissions: WRITE, valuationGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Reavaliar' }))
    await user.type(screen.getByRole('textbox', { name: 'Novo valor em estoque (R$)' }), '40')
    await user.type(screen.getByRole('textbox', { name: 'Motivo' }), 'Inventário')
    await user.click(screen.getByRole('button', { name: 'Registrar reavaliação' }))
    expect(await screen.findByText('Reavaliação registrada: diferença de R$ 8,75.')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(gw.calls.getItemValuation).toHaveLength(2))
  })

  it('valor igual ao atual usa o valor de quando o diálogo abriu', async () => {
    const gw = createFakeValuationGateway()
    const { user } = await renderValuation(section(), { permissions: WRITE, valuationGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Reavaliar' }))
    expect(screen.getByText(/Valor atual em estoque: R\$ 31,25/)).toBeTruthy()
  })
})
