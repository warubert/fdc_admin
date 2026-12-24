// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeActualCostGateway } from '../../costing/application/testing/fakeActualCostGateway'
import { createFakeOutputReportGateway } from '../application/testing/fakeOutputReportGateway'
import type { OutputReportRow } from '../domain/outputReport'
import { OutputReportScreen } from './OutputReportScreen'
import {
  ALL,
  PRODUCT_ID,
  renderProduction,
  resetNavigation,
  VARIANT_ID,
  type ProductionNavigation,
} from './testing/renderProduction'

const navigation = vi.hoisted((): ProductionNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/producao',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

const PATH = '/producao/relatorio'
const OTHER = '77777777-7777-4777-8777-000000000001'
const OTHER_PRODUCT_ID = '77777777-7777-4777-8777-0000000000p1'
const go = (query = '') => resetNavigation(navigation, { query, pathname: PATH })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-23T12:00:00Z'))
  go()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const rows: OutputReportRow[] = [
  {
    day: '2026-12-21',
    variantId: VARIANT_ID,
    sku: 'CAM-P-AZUL',
    productId: PRODUCT_ID,
    productName: 'Camiseta básica',
    goodQuantity: 1200,
    scrapQuantity: 2,
  },
  {
    day: '2026-12-20',
    variantId: OTHER,
    sku: 'CAL-M-PRETA',
    productId: OTHER_PRODUCT_ID,
    productName: 'Calça reta',
    goodQuantity: 0,
    scrapQuantity: 1,
  },
]
const gateway = (items = rows, total = items.length) =>
  createFakeOutputReportGateway({
    listOutputReport: { ok: true, value: { items, limit: 50, offset: 0, total } },
  })
const failing = (error: object) =>
  createFakeOutputReportGateway({
    listOutputReport: { ok: false, error: error as { kind: 'network' } },
  })
const render = (outputReportGateway = gateway(), permissions = ALL) => {
  const actualCostGateway = createFakeActualCostGateway()
  return renderProduction(<OutputReportScreen />, {
    outputReportGateway,
    actualCostGateway,
    permissions,
  })
}
const cells = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent)

describe('relatório de produção', () => {
  it('só com production.read: dias UTC, peças inteiras e nenhum custo', async () => {
    const outputReportGateway = gateway()
    const { container, actualCostGateway } = await render(outputReportGateway, ['production.read'])
    const table = await screen.findByRole('table', { name: 'Produção por dia e variante' })
    const [first, second] = within(table).getAllByRole('row').slice(1)
    expect(cells(first)).toEqual(['21/12/2026', 'Camiseta básicaCAM-P-AZUL', '1200', '2'])
    expect(cells(second)).toEqual(['20/12/2026', 'Calça retaCAL-M-PRETA', '0', '1'])
    expect(screen.getByText('Dias em UTC; período de até 366 dias')).toBeTruthy()
    expect(container.textContent).not.toContain('R$')
    expect(actualCostGateway.calls.getActualCost).toHaveLength(0)
    expect(outputReportGateway.calls.listOutputReport[0][0]).toEqual({
      from: '2026-11-24',
      to: '2026-12-23',
      variantId: null,
      page: 1,
    })
  })

  it('filtra pela variante do endereço e identifica cada linha pela resposta', async () => {
    go(`variante=${VARIANT_ID}&produto=${PRODUCT_ID}`)
    const outputReportGateway = gateway()
    await render(outputReportGateway)
    expect(await screen.findByText('Filtrado pela variante CAM-AZUL-M')).toBeTruthy()
    const table = await screen.findByRole('table', { name: 'Produção por dia e variante' })
    const [first, second] = within(table).getAllByRole('row').slice(1)
    expect(cells(first)[1]).toBe('Camiseta básicaCAM-P-AZUL')
    expect(cells(second)[1]).toBe('Calça retaCAL-M-PRETA')
    expect(outputReportGateway.calls.listOutputReport[0][0]).toMatchObject({
      variantId: VARIANT_ID,
    })
    expect(screen.getByRole('link', { name: 'Remover filtro' }).getAttribute('href')).toBe(
      `${PATH}?de=2026-11-24&ate=2026-12-23`,
    )
  })

  it.each([[['costing.read']], [['catalog.products.read']]])(
    '%j: acesso negado e nenhuma chamada',
    async (permissions) => {
      const outputReportGateway = gateway()
      await render(outputReportGateway, permissions)
      expect(
        screen.getByRole('heading', { name: 'Você não tem permissão para acessar esta área.' }),
      ).toBeTruthy()
      expect(outputReportGateway.calls.listOutputReport).toHaveLength(0)
    },
  )

  it('período de 367 dias não consulta', async () => {
    go('de=2025-12-01&ate=2026-12-02')
    const outputReportGateway = gateway()
    const { user } = await render(outputReportGateway)
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(screen.getByText('O período pode ter no máximo 366 dias.')).toBeTruthy()
    expect(outputReportGateway.calls.listOutputReport).toHaveLength(0)
  })

  it('envia o período pelo endereço e pagina', async () => {
    const { user } = await render(gateway(rows, 70))
    expect(await screen.findByText('Página 1 de 2 · 70 linhas')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Próxima' }))
    expect(navigation.router.push).toHaveBeenLastCalledWith(
      `${PATH}?de=2026-11-24&ate=2026-12-23&pagina=2`,
    )
    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-12-01' } })
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(navigation.router.push).toHaveBeenLastCalledWith(`${PATH}?de=2026-12-01&ate=2026-12-23`)
  })

  it('corrige a página além do total uma vez', async () => {
    go('pagina=5')
    await render(gateway([], 3))
    await waitFor(() =>
      expect(navigation.router.replace).toHaveBeenCalledWith(
        `${PATH}?de=2026-11-24&ate=2026-12-23`,
      ),
    )
    expect(navigation.router.replace).toHaveBeenCalledTimes(1)
  })

  it('vazio e 422', async () => {
    await render(gateway([]))
    expect(await screen.findByText('Nenhuma produção registrada neste período.')).toBeTruthy()
    cleanup()
    await render(failing({ kind: 'validation' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Período inválido para a API.')
  })

  it('429 mostra a espera e não repete sozinho', async () => {
    const outputReportGateway = failing({
      kind: 'unavailable',
      rateLimited: true,
      retryAfter: 30,
    })
    const { user } = await render(outputReportGateway)
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Muitas requisições. Aguarde 30 segundos e tente de novo.',
    )
    expect(outputReportGateway.calls.listOutputReport).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(outputReportGateway.calls.listOutputReport).toHaveLength(2))
  })

  it('403 mostra acesso negado', async () => {
    await render(failing({ kind: 'forbidden' }))
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
  })
})
