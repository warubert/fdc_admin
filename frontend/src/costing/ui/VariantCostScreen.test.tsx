// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  failResult as catalogFail,
  okResult as catalogOk,
} from '../../catalog/application/testing/fakeCategoryGateway'
import { createFakeProductGateway } from '../../catalog/application/testing/fakeProductGateway'
import {
  createFakeVariantGateway,
  variant,
} from '../../catalog/application/testing/fakeVariantGateway'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  incompleteVariantCost,
  noSpecificationVariantCost,
  operationLine,
  PRODUCT_ID,
  variantCost,
  VARIANT_ID,
  completeEstimate,
  incompleteEstimate,
} from '../application/testing/costingFixtures'
import {
  createFakeVariantCostGateway,
  failResult,
  okResult,
} from '../application/testing/fakeVariantCostGateway'
import type { VariantCost } from '../domain/variantCost'
import { VariantCostScreen } from './VariantCostScreen'
import {
  COSTING_READ,
  renderCosting,
  resetNavigation,
  type CostingNavigation,
} from './testing/renderCosting'
import { renderWithTwoStores, switchToBeta } from './testing/twoStores'

const navigation = vi.hoisted((): CostingNavigation => ({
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

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

/** Renderiza e espera o custo carregado (a seção "Preço e margem" só existe com o custo). */
async function render(cost: VariantCost, permissions = COSTING_READ) {
  const rendered = await renderCosting(<VariantCostScreen />, {
    permissions,
    variantCostGateway: createFakeVariantCostGateway({ getVariantCost: okResult(cost) }),
  })
  await screen.findByRole('region', { name: 'Preço e margem' })
  return rendered
}

const estimate = () => screen.getByRole('region', { name: 'Custo estimado' })
const margins = () => screen.getByRole('region', { name: 'Preço e margem' })
const cellsOf = (row: HTMLElement) => within(row).getAllByRole('cell')

describe('VariantCostScreen — estimativa completa', () => {
  it('mostra o cabeçalho, a referência e o total com seis casas', async () => {
    await render(variantCost())
    expect(await screen.findByRole('heading', { level: 1, name: 'CAM-AZUL-M' })).toBeTruthy()
    expect(screen.getByText('Camiseta básica')).toBeTruthy()
    expect(screen.getByText('Tamanho: M · Cor: Azul')).toBeTruthy()
    expect(screen.getByText('Ativa')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Voltar ao produto/ }).getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}`,
    )
    expect(within(estimate()).getByText('Ficha versão 3 · taxas de 19/12/2026')).toBeTruthy()
    expect(within(estimate()).getByText('Custo estimado por unidade: R$ 19,100000')).toBeTruthy()
    expect(screen.queryByText('Pendências')).toBeNull()
  })

  it('mostra a composição: materiais, operações, overhead e totais', async () => {
    await render(variantCost())
    const items = await screen.findByRole('table', { name: 'Materiais e embalagens' })
    expect(
      within(items)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual([
      'Material',
      'Tipo',
      'Quantidade-base',
      'Perda planejada',
      'Necessidade bruta',
      'Custo médio',
      'Custo',
    ])
    const [itemRow] = within(items).getAllByRole('row').slice(1)
    expect(cellsOf(itemRow).map((cell) => cell.textContent)).toEqual([
      '55555555 (não carregado)',
      'Material direto',
      '1,5 m',
      '5 %',
      '1,575 m',
      '10,000000',
      '15,750000',
    ])
    const operations = screen.getByRole('table', { name: 'Operações' })
    expect(
      within(operations)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual([
      'Sequência',
      'Operação',
      'Centro',
      'Máquina',
      'Preparação (informativo, fora do custo)',
      'Minutos por unidade',
      'Taxa de mão de obra',
      'Mão de obra',
      'Taxa da máquina',
      'Máquina',
    ])
    const [operationRow] = within(operations).getAllByRole('row').slice(1)
    const cells = cellsOf(operationRow).map((cell) => cell.textContent)
    expect(cells.slice(0, 2)).toEqual(['10', 'Corte'])
    expect(cells[4]).toBe('5 min')
    expect(cells[5]).toBe('6 min')
    expect(cells[6]).toContain('20,000000')
    expect(cells[7]).toBe('2,000000')
    expect(cells[8]).toContain('20,000000')
    expect(cells[8]).toContain('01/01/2026')
    expect(cells[9]).toBe('0,350000')
    const overhead = screen.getByRole('region', { name: 'Overhead' })
    expect(within(overhead).getByText('6 min')).toBeTruthy()
    expect(within(overhead).getByText('0,1 h')).toBeTruthy()
    expect(within(overhead).getByText('R$ 20,000000 por hora')).toBeTruthy()
    expect(within(overhead).getByText('1,000000')).toBeTruthy()
    const totals = screen.getByRole('region', { name: 'Totais' })
    expect(within(totals).getByText('Materiais diretos').nextSibling?.textContent).toBe('15,750000')
    expect(within(totals).getByText('Embalagem').nextSibling?.textContent).toBe('0,000000')
    expect(within(totals).getByText('Mão de obra').nextSibling?.textContent).toBe('2,000000')
    expect(within(totals).getByText('Máquinas').nextSibling?.textContent).toBe('0,350000')
    expect(within(totals).getByText('Overhead').nextSibling?.textContent).toBe('1,000000')
    expect(within(totals).getByText('Total').nextSibling?.textContent).toBe('19,100000')
  })

  it('todas as células das tabelas têm data-label', async () => {
    await render(variantCost())
    for (const name of ['Materiais e embalagens', 'Operações']) {
      const table = await screen.findByRole('table', { name })
      for (const cell of within(table).getAllByRole('cell')) {
        expect(cell.getAttribute('data-label')).toBeTruthy()
      }
    }
  })

  it('preparação é informativa e a máquina ausente mostra "Sem máquina"', async () => {
    await render(
      variantCost({
        estimate: completeEstimate({
          operations: [
            operationLine({
              machineId: null,
              machineRate: null,
              machineCost: null,
            }),
          ],
        }),
      }),
    )
    const operations = await screen.findByRole('table', { name: 'Operações' })
    const [row] = within(operations).getAllByRole('row').slice(1)
    const cells = cellsOf(row)
    expect(cells[3].textContent).toBe('Sem máquina')
    expect(cells[9].textContent).toBe('Sem máquina')
    expect(cells[4].textContent).toBe('5 min')
  })

  it('máquina sem taxa vigente mostra "Indisponível" no custo, nunca zero', async () => {
    await render(
      variantCost({
        estimate: incompleteEstimate({
          operations: [operationLine({ machineRate: null, machineCost: null })],
        }),
      }),
    )
    const operations = await screen.findByRole('table', { name: 'Operações' })
    const [row] = within(operations).getAllByRole('row').slice(1)
    const cells = cellsOf(row)
    expect(cells[8].textContent).toBe('Indisponível')
    expect(cells[9].textContent).toBe('Indisponível')
  })
})

describe('VariantCostScreen — estimativa incompleta', () => {
  it('lista as pendências e mostra "Indisponível" em linha, componente e total', async () => {
    await render(incompleteVariantCost())
    expect(await within(estimate()).findByText('Custo incompleto')).toBeTruthy()
    expect(within(estimate()).queryByText(/Custo estimado por unidade/)).toBeNull()
    const list = within(estimate()).getByRole('list', { name: 'Pendências' })
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Material 55555555 (não carregado) sem custo médio',
      'Loja sem taxa de overhead vigente',
    ])
    const items = screen.getByRole('table', { name: 'Materiais e embalagens' })
    const [row] = within(items).getAllByRole('row').slice(1)
    const cells = cellsOf(row).map((cell) => cell.textContent)
    expect(cells[5]).toBe('Indisponível')
    expect(cells[6]).toBe('Indisponível')
    const totals = screen.getByRole('region', { name: 'Totais' })
    expect(within(totals).getByText('Materiais diretos').nextSibling?.textContent).toBe(
      'Indisponível',
    )
    expect(within(totals).getByText('Total').nextSibling?.textContent).toBe('Indisponível')
    // Os demais componentes continuam visíveis.
    expect(within(totals).getByText('Mão de obra').nextSibling?.textContent).toBe('2,000000')
    const overhead = screen.getByRole('region', { name: 'Overhead' })
    expect(within(overhead).getAllByText('Indisponível').length).toBeGreaterThan(0)
  })
})

describe('VariantCostScreen — sem ficha técnica vigente', () => {
  it('explica e oferece o link da ficha só com engineering.read', async () => {
    await render(noSpecificationVariantCost(), [...COSTING_READ, 'engineering.read'])
    expect(
      await within(estimate()).findByText(
        'Esta variante não tem ficha técnica vigente; não há custo estimado.',
      ),
    ).toBeTruthy()
    const link = within(estimate()).getByRole('link', { name: 'Ficha técnica' })
    expect(link.getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/ficha-tecnica`,
    )
    expect(screen.queryByRole('table', { name: 'Materiais e embalagens' })).toBeNull()
  })

  it('sem engineering.read não mostra o link', async () => {
    await render(noSpecificationVariantCost())
    await within(estimate()).findByText(/não tem ficha técnica vigente/)
    expect(within(estimate()).queryByRole('link', { name: 'Ficha técnica' })).toBeNull()
  })
})

describe('VariantCostScreen — preço e margem', () => {
  it('mostra o preço e as margens com o valor e o percentual', async () => {
    await render(variantCost())
    await within(margins()).findByText('Preço vigente: R$ 50,00')
    expect(within(margins()).getByText('Margem estimada: R$ 30,90 · 61,80 %')).toBeTruthy()
    expect(within(margins()).getByText('Margem padrão: R$ 30,90 · 61,80 %')).toBeTruthy()
  })

  it('mostra a margem negativa com o sinal', async () => {
    await render(
      variantCost({
        estimatedMargin: { amount: '-5.10', percent: '-10.20' },
      }),
    )
    await within(margins()).findByText('Margem estimada: −R$ 5,10 · −10,20 %')
  })

  it('sem preço mostra "Sem preço" e o motivo da margem', async () => {
    await render(
      variantCost({
        price: null,
        estimatedMargin: { amount: null, percent: null },
        standardMargin: { amount: null, percent: null },
      }),
    )
    await within(margins()).findByText('Sem preço')
    expect(within(margins()).getByText('Margem estimada: Indisponível — sem preço')).toBeTruthy()
    expect(within(margins()).getByText('Margem padrão: Indisponível — sem preço')).toBeTruthy()
  })

  it('custo incompleto e sem padrão explicam a margem indisponível', async () => {
    await render(incompleteVariantCost())
    await within(margins()).findByText('Preço vigente: R$ 50,00')
    expect(
      within(margins()).getByText('Margem estimada: Indisponível — custo incompleto'),
    ).toBeTruthy()
    expect(
      within(margins()).getByText('Margem padrão: Indisponível — sem custo padrão'),
    ).toBeTruthy()
  })

  it('preço zero indisponibiliza só o percentual', async () => {
    await render(
      variantCost({
        price: { amount: '0.00', currency: 'BRL' },
        estimatedMargin: { amount: '-19.10', percent: null },
      }),
    )
    await within(margins()).findByText('Margem estimada: −R$ 19,10 · Indisponível — preço zero')
  })
})

describe('VariantCostScreen — carregamento, falha e acesso', () => {
  it('mostra "Carregando custo…" enquanto consulta', async () => {
    const pending = deferred<Result<VariantCost>>()
    await renderCosting(<VariantCostScreen />, {
      permissions: COSTING_READ,
      variantCostGateway: createFakeVariantCostGateway({ getVariantCost: () => pending.promise }),
    })
    expect(await screen.findByText('Carregando custo…')).toBeTruthy()
  })

  it('na falha mostra mensagem própria (nunca a da API) e "Tentar de novo" refaz a consulta', async () => {
    const variantCostGateway = createFakeVariantCostGateway({
      getVariantCost: failResult('unexpected'),
    })
    const { user } = await renderCosting(<VariantCostScreen />, {
      permissions: COSTING_READ,
      variantCostGateway,
    })
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe('Não foi possível carregar. Tente novamente.')
    variantCostGateway.respond('getVariantCost', okResult(variantCost()))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText(/Custo estimado por unidade/)).toBeTruthy()
    expect(variantCostGateway.calls.getVariantCost).toHaveLength(2)
  })

  it('404 do custo: variante indisponível', async () => {
    await renderCosting(<VariantCostScreen />, {
      permissions: COSTING_READ,
      variantCostGateway: createFakeVariantCostGateway({ getVariantCost: failResult('not_found') }),
    })
    expect(
      await screen.findByRole('heading', { name: 'Esta variante não está disponível.' }),
    ).toBeTruthy()
  })

  it('sem costing.read: acesso negado e nenhuma consulta de custeio', async () => {
    const variantCostGateway = createFakeVariantCostGateway()
    await renderCosting(<VariantCostScreen />, {
      permissions: ['catalog.products.read'],
      variantCostGateway,
    })
    expect(await screen.findByText(/Você não tem permissão para acessar esta área/)).toBeTruthy()
    for (const calls of Object.values(variantCostGateway.calls)) expect(calls).toHaveLength(0)
  })

  it.each([
    ['produto fora do formato', { produtoId: 'abc', varianteId: VARIANT_ID }],
    ['variante fora do formato', { produtoId: PRODUCT_ID, varianteId: 'abc' }],
  ])('%s: indisponível, sem consulta', async (_name, ids) => {
    resetNavigation(navigation, ids)
    const variantCostGateway = createFakeVariantCostGateway()
    const productGateway = createFakeProductGateway()
    await renderCosting(<VariantCostScreen />, {
      permissions: COSTING_READ,
      variantCostGateway,
      productGateway,
    })
    expect(
      await screen.findByRole('heading', { name: 'Esta variante não está disponível.' }),
    ).toBeTruthy()
    for (const calls of Object.values(variantCostGateway.calls)) expect(calls).toHaveLength(0)
    expect(productGateway.calls.get).toHaveLength(0)
  })

  it('variante de outro produto: indisponível, sem consulta de custo', async () => {
    const variantCostGateway = createFakeVariantCostGateway()
    await renderCosting(<VariantCostScreen />, {
      permissions: COSTING_READ,
      variantCostGateway,
      variantGateway: createFakeVariantGateway({
        list: catalogOk([variant({ id: '99999999-9999-4999-8999-999999999999' })]),
      }),
    })
    expect(
      await screen.findByRole('heading', { name: 'Esta variante não está disponível.' }),
    ).toBeTruthy()
    expect(variantCostGateway.calls.getVariantCost).toHaveLength(0)
  })

  it('produto 404: indisponível', async () => {
    await renderCosting(<VariantCostScreen />, {
      permissions: COSTING_READ,
      productGateway: createFakeProductGateway({ get: catalogFail('not_found') }),
    })
    expect(
      await screen.findByRole('heading', { name: 'Esta variante não está disponível.' }),
    ).toBeTruthy()
  })

  it('falha ao carregar o produto: nova tentativa', async () => {
    const productGateway = createFakeProductGateway({ get: catalogFail('network') })
    const { user } = await renderCosting(<VariantCostScreen />, {
      permissions: COSTING_READ,
      productGateway,
    })
    await screen.findByRole('alert')
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    await waitFor(() => expect(productGateway.calls.get.length).toBeGreaterThan(1))
  })
})

describe('VariantCostScreen — troca de loja', () => {
  it('volta a /produtos e descarta a resposta atrasada da loja anterior', async () => {
    const pending = deferred<Result<VariantCost>>()
    const variantCostGateway = createFakeVariantCostGateway({
      getVariantCost: () => pending.promise,
    })
    const { user, store } = await renderWithTwoStores(<VariantCostScreen />, {
      variantCostGateway,
    })
    await screen.findByText('Carregando custo…')
    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/produtos'))
    pending.resolve({ ok: true, value: variantCost() })
    await waitFor(() => expect(store.getState().variantCosts.costs).toEqual({}))
    expect(screen.queryByText(/Custo estimado por unidade/)).toBeNull()
    expect(variantCostGateway.calls.getVariantCost).toHaveLength(1)
  })
})
