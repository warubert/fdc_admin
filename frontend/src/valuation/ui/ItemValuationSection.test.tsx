// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  automaticOpeningEntry,
  createFakeValuationGateway,
  entries,
  failResult,
  itemValuation,
  MATERIAL_ID,
  movementEntry,
  okResult,
  openingEntry,
  paginateEntries,
  revaluationEntry,
  uncostedItem,
  VARIANT_ID,
  variantValuation,
} from '../application/testing/fakeValuationGateway'
import { ItemValuationSection } from './ItemValuationSection'
import {
  READ,
  renderValuation,
  resetNavigation,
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

const material = () => <ItemValuationSection itemKind="material" itemId={MATERIAL_ID} />

describe('ItemValuationSection — resumo', () => {
  it('material com custo: quantidade, valor e custo médio na unidade-base', async () => {
    const gw = createFakeValuationGateway()
    await renderValuation(material(), { permissions: READ, valuationGateway: gw })
    const section = await screen.findByRole('region', { name: 'Valorização' })
    expect(await within(section).findByText('12,5 m')).toBeTruthy()
    expect(within(section).getByText('Valor em estoque')).toBeTruthy()
    expect(within(section).getByText('R$ 31,25')).toBeTruthy()
    expect(within(section).getByText('R$ 2,500000 por m')).toBeTruthy()
    expect(gw.calls.getItemValuation[0].slice(0, 2)).toEqual(['material', MATERIAL_ID])
  })

  it('variante: quantidade em unidades e custo médio por unidade', async () => {
    const gw = createFakeValuationGateway()
    await renderValuation(<ItemValuationSection itemKind="variant" itemId={VARIANT_ID} />, {
      permissions: READ,
      valuationGateway: gw,
    })
    const section = await screen.findByRole('region', { name: 'Valorização' })
    expect(await within(section).findByText('8 un.')).toBeTruthy()
    expect(within(section).getByText('R$ 120,00')).toBeTruthy()
    expect(within(section).getByText('R$ 15,000000 por unidade')).toBeTruthy()
    expect(gw.calls.getItemValuation[0].slice(0, 2)).toEqual(['variant', VARIANT_ID])
  })

  it('sem custo: "Sem custo" no valor e "—" no custo médio, nunca zero', async () => {
    await renderValuation(material(), {
      permissions: READ,
      valuationGateway: createFakeValuationGateway({ getItemValuation: okResult(uncostedItem()) }),
    })
    const section = await screen.findByRole('region', { name: 'Valorização' })
    expect(await within(section).findByText('Sem custo')).toBeTruthy()
    expect(within(section).queryByText(/R\$ 0/)).toBeNull()
    const average = within(section).getByText('Custo médio').parentElement!
    expect(within(average).getByText('—')).toBeTruthy()
  })

  it('variante sem custo usa o rótulo próprio, sem unidade no custo médio', async () => {
    await renderValuation(<ItemValuationSection itemKind="variant" itemId={VARIANT_ID} />, {
      permissions: READ,
      valuationGateway: createFakeValuationGateway({
        getItemValuation: okResult(
          variantValuation({ hasCost: false, stockValue: null, averageUnitCost: null }),
        ),
      }),
    })
    expect(await screen.findByText('Sem custo')).toBeTruthy()
  })

  it('carregando e falha com nova tentativa', async () => {
    const gw = createFakeValuationGateway({ getItemValuation: failResult('network') })
    const { user } = await renderValuation(material(), { permissions: READ, valuationGateway: gw })
    expect(await screen.findByText('Valorização indisponível.')).toBeTruthy()
    gw.respond('getItemValuation', okResult(itemValuation()))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('R$ 31,25')).toBeTruthy()
    expect(gw.calls.getItemValuation).toHaveLength(2)
  })

  it('mostra "Carregando valorização…" enquanto consulta', async () => {
    const gw = createFakeValuationGateway({
      getItemValuation: () => new Promise(() => undefined),
    })
    await renderValuation(material(), { permissions: READ, valuationGateway: gw })
    expect(await screen.findByText('Carregando valorização…')).toBeTruthy()
  })

  it('não exibe mensagem da API', async () => {
    const gw = createFakeValuationGateway({
      getItemValuation: () =>
        ({ ok: false, error: { kind: 'unexpected', message: 'boom' } }) as never,
    })
    await renderValuation(material(), { permissions: READ, valuationGateway: gw })
    await screen.findByText('Valorização indisponível.')
    expect(screen.queryByText('boom')).toBeNull()
  })
})

describe('ItemValuationSection — histórico valorizado', () => {
  const rowOf = (text: string) => screen.getByText(text).closest('tr')!

  it('mostra tipos, sinais, valores e "—" para nulos', async () => {
    const gw = createFakeValuationGateway({
      listValuationEntries: okResult([
        movementEntry({ quantityDelta: '-2.5', valueDelta: '-6.25', stockValueAfter: '25.00' }),
        openingEntry({ id: 'e2', unitCost: '2.500000' }),
        automaticOpeningEntry({ id: 'e3' }),
        revaluationEntry({ id: 'e4' }),
        movementEntry({
          id: 'e5',
          movementReason: 'inventory_count',
          valueDelta: null,
          unitCost: null,
          stockValueAfter: null,
          averageUnitCostAfter: null,
          quantityDelta: '3',
        }),
      ]),
    })
    await renderValuation(material(), { permissions: READ, valuationGateway: gw })
    expect(await screen.findByRole('heading', { name: 'Histórico valorizado' })).toBeTruthy()
    const table = await screen.findByRole('table', { name: 'Histórico valorizado' })
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((header) => header.textContent)
    expect(headers).toEqual([
      'Data',
      'Tipo',
      'Quantidade',
      'Valor',
      'Custo unitário',
      'Valor após',
      'Custo médio após',
      'Motivo',
    ])
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(5)

    const [saida, inicial, automatica, reavaliacao, nulos] = rows
    expect(within(saida).getByText('Movimento — Recebimento de compra')).toBeTruthy()
    expect(within(saida).getByText('−2,5 m')).toBeTruthy()
    expect(within(saida).getByText('−R$ 6,25')).toBeTruthy()
    expect(within(saida).getByText('R$ 25,00')).toBeTruthy()
    expect(within(saida).getByText(/18\/12\/2026/)).toBeTruthy()

    expect(within(inicial).getByText('Valorização inicial manual')).toBeTruthy()
    expect(within(inicial).getByText('+R$ 31,25')).toBeTruthy()
    expect(within(inicial).getAllByText('R$ 2,500000')).toHaveLength(2)
    expect(within(automatica).getByText('Valorização inicial automática')).toBeTruthy()

    expect(within(reavaliacao).getByText('Reavaliação')).toBeTruthy()
    expect(within(reavaliacao).getByText('+R$ 8,75')).toBeTruthy()
    expect(within(reavaliacao).getByText('Inventário de dezembro')).toBeTruthy()

    expect(within(nulos).getByText('Movimento — Contagem de inventário')).toBeTruthy()
    expect(within(nulos).getByText('+3 m')).toBeTruthy()
    // valor, custo unitário, valor após, custo médio após e motivo ausentes
    expect(within(nulos).getAllByText('—')).toHaveLength(5)
    void rowOf
  })

  it('variante: quantidade em unidades', async () => {
    await renderValuation(<ItemValuationSection itemKind="variant" itemId={VARIANT_ID} />, {
      permissions: READ,
      valuationGateway: createFakeValuationGateway({
        listValuationEntries: okResult([
          movementEntry({ itemKind: 'variant', quantityDelta: '10' }),
        ]),
      }),
    })
    const table = await screen.findByRole('table', { name: 'Histórico valorizado' })
    expect(within(table).getByText('+10 un.')).toBeTruthy()
  })

  it('sem registros', async () => {
    await renderValuation(material(), { permissions: READ })
    expect(await screen.findByText('Nenhum registro valorizado.')).toBeTruthy()
  })

  it('falha do histórico não derruba o resumo e permite nova tentativa', async () => {
    const gw = createFakeValuationGateway({ listValuationEntries: failResult('network') })
    const { user } = await renderValuation(material(), { permissions: READ, valuationGateway: gw })
    expect(
      await screen.findByText('Não foi possível carregar o histórico valorizado.'),
    ).toBeTruthy()
    expect(screen.getByText('R$ 31,25')).toBeTruthy()
    gw.respond('listValuationEntries', okResult(entries(1)))
    const section = screen.getByRole('region', { name: 'Valorização' })
    await user.click(within(section).getAllByRole('button', { name: 'Tentar de novo' })[0])
    expect(await screen.findByRole('table', { name: 'Histórico valorizado' })).toBeTruthy()
  })

  it('pagina de 25 em 25 com "Mais antigos" e "Mais recentes"', async () => {
    const all = entries(30)
    const gw = createFakeValuationGateway({ listValuationEntries: paginateEntries(all) })
    const { user } = await renderValuation(material(), { permissions: READ, valuationGateway: gw })
    const table = await screen.findByRole('table', { name: 'Histórico valorizado' })
    expect(within(table).getAllByRole('row')).toHaveLength(26)
    expect(
      (screen.getByRole('button', { name: /Mais recentes/ }) as HTMLButtonElement).disabled,
    ).toBe(true)

    await user.click(screen.getByRole('button', { name: /Mais antigos/ }))
    await waitFor(() =>
      expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(6),
    )
    expect(gw.calls.listValuationEntries.at(-1)![2]).toEqual({ limit: 25, offset: 25 })
    expect(screen.queryByRole('button', { name: /Mais antigos/ })).toBeNull()

    await user.click(screen.getByRole('button', { name: /Mais recentes/ }))
    await waitFor(() =>
      expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(26),
    )
  })
})

describe('ItemValuationSection — permissões', () => {
  it.each([
    ['sem custo', ['inventory.stock.read']],
    ['sem leitura de estoque', ['inventory.costs.read']],
    ['sem nenhuma', []],
  ])('%s: não mostra a seção nem consulta', async (_name, permissions) => {
    const gw = createFakeValuationGateway()
    await renderValuation(material(), { permissions, valuationGateway: gw })
    expect(screen.queryByRole('region', { name: 'Valorização' })).toBeNull()
    expect(screen.queryByText('Valorização')).toBeNull()
    expect(gw.calls.getItemValuation).toHaveLength(0)
    expect(gw.calls.listValuationEntries).toHaveLength(0)
  })
})
