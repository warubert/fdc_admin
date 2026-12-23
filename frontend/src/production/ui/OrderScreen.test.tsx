// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { okResult as catalogOk } from '../../catalog/application/testing/fakeCategoryGateway'
import {
  createFakeVariantGateway,
  variant,
} from '../../catalog/application/testing/fakeVariantGateway'
import {
  createFakeProductGateway,
  product,
} from '../../catalog/application/testing/fakeProductGateway'
import {
  createFakeMaterialGateway,
  material,
  okResult as materialOk,
} from '../../materials/application/testing/fakeMaterialGateway'
import { createFakeWorkCenterGateway } from '../../resources/application/testing/fakeResourceGateways'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import {
  createFakeProductionGateway,
  failResult,
  okResult,
} from '../application/testing/fakeProductionGateway'
import {
  OTHER_MATERIAL_ID,
  order,
  ORDER_ID,
  orderOperation,
  plannedMaterial,
  plannedOrder,
  VARIANT_ID as ORDER_VARIANT_ID,
} from '../application/testing/productionFixtures'
import { OrderScreen } from './OrderScreen'
import {
  ALL,
  MANAGE,
  PRODUCT_ID,
  READ,
  renderProduction,
  resetNavigation,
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

beforeEach(() => resetNavigation(navigation, { ordemId: ORDER_ID }))
afterEach(cleanup)

const gatewayWith = (current = order()) =>
  createFakeProductionGateway({ getOrder: okResult(current) })

describe('OrderScreen — cabeçalho e dados', () => {
  it('mostra "Ordem {n}", o estado e os dados sem ids de usuário', async () => {
    await renderProduction(<OrderScreen />, {
      productionGateway: gatewayWith(order({ note: 'Urgente', quantity: 10 })),
      permissions: READ,
    })
    expect(await screen.findByRole('heading', { name: /Ordem 7/ })).toBeTruthy()
    expect(screen.getAllByText('Rascunho').length).toBeGreaterThan(0)
    expect(screen.getByText('Urgente')).toBeTruthy()
    expect(screen.getByText('Versão 3')).toBeTruthy()
    expect(screen.getByText('31/12/2026')).toBeTruthy()
    expect(screen.getByText(formatOccurredAt('2026-12-20T12:00:00Z'))).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/user/i)
  })

  it('navegação das subpáginas com aria-current e sem contexto de variante', async () => {
    await renderProduction(<OrderScreen />, { permissions: READ })
    const nav = await screen.findByRole('navigation', { name: 'Páginas da ordem' })
    const links = within(nav).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual([
      'Resumo',
      'Apontamentos',
      'Materiais',
      'Entregas',
    ])
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      `/producao/${ORDER_ID}`,
      `/producao/${ORDER_ID}/apontamentos`,
      `/producao/${ORDER_ID}/materiais`,
      `/producao/${ORDER_ID}/entregas`,
    ])
    expect(within(nav).getByRole('link', { name: 'Resumo' }).getAttribute('aria-current')).toBe(
      'page',
    )
    expect(
      within(nav).getByRole('link', { name: 'Entregas' }).getAttribute('aria-current'),
    ).toBeNull()
  })

  it('sem o contexto da variante mostra "Variante sem identificação" e não consulta o catálogo', async () => {
    const productGateway = createFakeProductGateway()
    const variantGateway = createFakeVariantGateway()
    await renderProduction(<OrderScreen />, { permissions: ALL, productGateway, variantGateway })
    await screen.findByRole('heading', { name: /Ordem 7/ })
    expect(screen.getByText('Variante sem identificação')).toBeTruthy()
    expect(screen.getByText(/Abra pela página do produto para ver o SKU/)).toBeTruthy()
    expect(productGateway.calls.get).toHaveLength(0)
    expect(variantGateway.calls.list).toHaveLength(0)
    expect(screen.getByRole('link', { name: /Voltar às ordens/ }).getAttribute('href')).toBe(
      '/producao',
    )
  })

  it('com ?produto&variante coerentes mostra o SKU e preserva o contexto nos links', async () => {
    navigation.params = new URLSearchParams(`produto=${PRODUCT_ID}&variante=${ORDER_VARIANT_ID}`)
    await renderProduction(<OrderScreen />, {
      permissions: ALL,
      productGateway: createFakeProductGateway({ get: catalogOk(product({ id: PRODUCT_ID })) }),
      variantGateway: createFakeVariantGateway({
        list: catalogOk([variant({ id: ORDER_VARIANT_ID, productId: PRODUCT_ID, sku: 'SKU-OK' })]),
      }),
    })
    expect(await screen.findByText('SKU-OK')).toBeTruthy()
    expect(screen.queryByText('Variante sem identificação')).toBeNull()
    const nav = screen.getByRole('navigation', { name: 'Páginas da ordem' })
    expect(within(nav).getByRole('link', { name: 'Entregas' }).getAttribute('href')).toBe(
      `/producao/${ORDER_ID}/entregas?produto=${PRODUCT_ID}&variante=${ORDER_VARIANT_ID}`,
    )
    expect(
      screen.getByRole('link', { name: /Voltar às ordens da variante/ }).getAttribute('href'),
    ).toBe(`/produtos/${PRODUCT_ID}/variantes/${ORDER_VARIANT_ID}/producao`)
  })

  it('variante divergente da ordem não é consultada nem mostrada', async () => {
    const other = '0a1b2c3d-0000-4000-8000-0000000000ab'
    navigation.params = new URLSearchParams(`produto=${PRODUCT_ID}&variante=${other}`)
    const productGateway = createFakeProductGateway()
    await renderProduction(<OrderScreen />, { permissions: ALL, productGateway })
    await screen.findByRole('heading', { name: /Ordem 7/ })
    expect(screen.getByText('Variante sem identificação')).toBeTruthy()
    expect(productGateway.calls.get).toHaveLength(0)
  })

  it('sem leitura do catálogo o SKU não é consultado', async () => {
    navigation.params = new URLSearchParams(`produto=${PRODUCT_ID}&variante=${ORDER_VARIANT_ID}`)
    const productGateway = createFakeProductGateway()
    await renderProduction(<OrderScreen />, { permissions: READ, productGateway })
    await screen.findByRole('heading', { name: /Ordem 7/ })
    expect(screen.getByText('Variante sem identificação')).toBeTruthy()
    expect(productGateway.calls.get).toHaveLength(0)
  })

  it('404 mostra "Ordem não encontrada." sem dados', async () => {
    await renderProduction(<OrderScreen />, {
      productionGateway: createFakeProductionGateway({ getOrder: failResult('not_found') }),
      permissions: READ,
    })
    expect(await screen.findByText('Ordem não encontrada.')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: /Ordem 7/ })).toBeNull()
  })

  it('falha: "Tentar de novo" recarrega', async () => {
    const productionGateway = createFakeProductionGateway({ getOrder: failResult('network') })
    const { user } = await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: READ,
    })
    await screen.findByRole('alert')
    productionGateway.respond('getOrder', okResult(order()))
    await user.click(screen.getByRole('button', { name: /Tentar de novo/ }))
    expect(await screen.findByRole('heading', { name: /Ordem 7/ })).toBeTruthy()
  })

  it('id da URL inválido não consulta', async () => {
    resetNavigation(navigation, { ordemId: 'abc' })
    const productionGateway = createFakeProductionGateway()
    await renderProduction(<OrderScreen />, { productionGateway, permissions: READ })
    expect(await screen.findByText('Ordem não encontrada.')).toBeTruthy()
    expect(productionGateway.calls.getOrder).toHaveLength(0)
  })

  it('sem production.read nada é consultado', async () => {
    const productionGateway = createFakeProductionGateway()
    await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: ['catalog.products.read'],
    })
    expect(await screen.findByText(/não tem permissão/)).toBeTruthy()
    for (const calls of Object.values(productionGateway.calls)) expect(calls).toHaveLength(0)
  })
})

describe('OrderScreen — rascunho', () => {
  it('mostra as ações de rascunho só com production.manage', async () => {
    await renderProduction(<OrderScreen />, { permissions: READ })
    await screen.findByRole('heading', { name: /Ordem 7/ })
    for (const name of ['Editar', 'Atualizar ficha', 'Planejar']) {
      expect(screen.queryByRole('button', { name })).toBeNull()
    }
    cleanup()
    await renderProduction(<OrderScreen />, { permissions: MANAGE })
    await screen.findByRole('heading', { name: /Ordem 7/ })
    for (const name of ['Editar', 'Atualizar ficha', 'Planejar']) {
      expect(screen.getByRole('button', { name })).toBeTruthy()
    }
  })

  it('materiais vazios em rascunho orientam o planejamento', async () => {
    await renderProduction(<OrderScreen />, { permissions: READ })
    await screen.findByRole('heading', { name: /Ordem 7/ })
    expect(screen.getByText('Os materiais aparecem após o planejamento.')).toBeTruthy()
  })

  it('"Planejar" envia a revisão e recarrega a ordem', async () => {
    const productionGateway = gatewayWith(order({ revision: 4 }))
    const { user } = await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Planejar' }))
    await waitFor(() => expect(productionGateway.calls.planOrder).toEqual([[ORDER_ID, 4]]))
    await waitFor(() => expect(productionGateway.calls.getOrder.length).toBeGreaterThan(1))
  })

  it('specification_not_current orienta a atualizar a ficha', async () => {
    const productionGateway = createFakeProductionGateway({
      getOrder: okResult(order()),
      planOrder: failResult('conflict', 'specification_not_current'),
    })
    const { user } = await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Planejar' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /A ficha da ordem não é mais a vigente\. Atualize a ficha antes de planejar\./,
    )
    expect(screen.getByRole('button', { name: 'Atualizar ficha' })).toBeTruthy()
  })

  it('"Atualizar ficha" envia a revisão', async () => {
    const productionGateway = gatewayWith(order({ revision: 2 }))
    const { user } = await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    await user.click(await screen.findByRole('button', { name: 'Atualizar ficha' }))
    await waitFor(() =>
      expect(productionGateway.calls.refreshSpecification).toEqual([[ORDER_ID, 2]]),
    )
  })

  it('botões ficam desabilitados durante o envio e há um único POST', async () => {
    let release: (value: unknown) => void = () => {}
    const productionGateway = createFakeProductionGateway({
      getOrder: okResult(order()),
      planOrder: () => new Promise((resolve) => (release = resolve)) as never,
    })
    const { user } = await renderProduction(<OrderScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    const plan = await screen.findByRole('button', { name: 'Planejar' })
    await user.dblClick(plan)
    expect(productionGateway.calls.planOrder).toHaveLength(1)
    expect((screen.getByRole('button', { name: 'Planejar' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
    expect(
      (screen.getByRole('button', { name: 'Atualizar ficha' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    release(okResult(order()))
    await waitFor(() =>
      expect((screen.getByRole('button', { name: 'Planejar' }) as HTMLButtonElement).disabled).toBe(
        false,
      ),
    )
  })

  describe('"Editar"', () => {
    it('abre com os dados atuais e envia a revisão lida', async () => {
      const productionGateway = gatewayWith(
        order({ revision: 3, quantity: 10, dueDate: '2026-12-31', note: 'Obs' }),
      )
      const { user } = await renderProduction(<OrderScreen />, {
        productionGateway,
        permissions: MANAGE,
      })
      await user.click(await screen.findByRole('button', { name: 'Editar' }))
      const quantity = screen.getByLabelText('Quantidade') as HTMLInputElement
      expect(quantity.value).toBe('10')
      expect((screen.getByLabelText(/Prazo/) as HTMLInputElement).value).toBe('2026-12-31')
      expect((screen.getByLabelText(/Observação/) as HTMLTextAreaElement).value).toBe('Obs')
      await user.clear(quantity)
      await user.type(quantity, '12')
      await user.click(screen.getByRole('button', { name: 'Salvar' }))
      await waitFor(() =>
        expect(productionGateway.calls.updateOrder[0]).toEqual([
          ORDER_ID,
          { revision: 3, quantity: 12, dueDate: '2026-12-31', note: 'Obs' },
        ]),
      )
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    })

    it('stale_revision mantém o digitado e orienta a revisar', async () => {
      const productionGateway = createFakeProductionGateway({
        getOrder: okResult(order({ revision: 3 })),
        updateOrder: failResult('conflict', 'stale_revision'),
      })
      const { user } = await renderProduction(<OrderScreen />, {
        productionGateway,
        permissions: MANAGE,
      })
      await user.click(await screen.findByRole('button', { name: 'Editar' }))
      const quantity = screen.getByLabelText('Quantidade') as HTMLInputElement
      await user.clear(quantity)
      await user.type(quantity, '15')
      await user.click(screen.getByRole('button', { name: 'Salvar' }))
      const dialog = await screen.findByRole('dialog')
      expect((await within(dialog).findByRole('alert')).textContent).toMatch(
        /A ordem foi alterada por outra pessoa/,
      )
      expect((within(dialog).getByLabelText('Quantidade') as HTMLInputElement).value).toBe('15')
      await waitFor(() => expect(productionGateway.calls.getOrder.length).toBeGreaterThan(1))
    })
  })
})

describe('OrderScreen — ordem planejada', () => {
  const planned = () =>
    plannedOrder({
      materials: [
        plannedMaterial(),
        plannedMaterial({
          position: 2,
          materialId: OTHER_MATERIAL_ID,
          kind: 'packaging',
          baseQuantity: '1',
          baseUnit: 'unit',
          plannedLossPercent: '0',
          requiredQuantity: '10',
        }),
      ],
      operations: [orderOperation({ machineId: null })],
    })

  it('materiais e operações com nomes pelos índices', async () => {
    await renderProduction(<OrderScreen />, {
      productionGateway: gatewayWith(planned()),
      permissions: ALL,
      materialGateway: createFakeMaterialGateway({
        list: materialOk([material({ name: 'Tecido algodão' })]),
      }),
      workCenterGateway: createFakeWorkCenterGateway(),
    })
    const materials = await screen.findByRole('table', { name: 'Materiais' })
    expect(
      within(materials)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Posição', 'Material', 'Tipo', 'Por unidade', 'Perda planejada (%)', 'Necessidade'])
    expect(within(materials).getByText('Tecido algodão')).toBeTruthy()
    expect(within(materials).getByText('Matéria-prima')).toBeTruthy()
    expect(within(materials).getByText('Embalagem')).toBeTruthy()
    // Sem nome no índice: rótulo neutro, nunca o id.
    expect(within(materials).getByText('Material indisponível')).toBeTruthy()
    expect(within(materials).getByText('15,75')).toBeTruthy()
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
      'Preparação',
      'Por unidade',
      'Total planejado (min)',
      'Estado',
      'Ações',
    ])
    expect(within(operations).getByText('Corte')).toBeTruthy()
    expect(within(operations).getByText('Sem máquina')).toBeTruthy()
    expect(within(operations).getByText('Pendente')).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/)
  })

  it('sem materials.read e resources.read não consulta os índices e usa rótulos neutros', async () => {
    const materialGateway = createFakeMaterialGateway()
    const workCenterGateway = createFakeWorkCenterGateway()
    await renderProduction(<OrderScreen />, {
      productionGateway: gatewayWith(planned()),
      permissions: MANAGE,
      materialGateway,
      workCenterGateway,
    })
    const operations = await screen.findByRole('table', { name: 'Operações' })
    expect(within(operations).getByText('Centro indisponível')).toBeTruthy()
    expect(materialGateway.calls.list).toHaveLength(0)
    expect(workCenterGateway.calls.list).toHaveLength(0)
  })

  it('planejada não oferece ações de rascunho', async () => {
    await renderProduction(<OrderScreen />, {
      productionGateway: gatewayWith(planned()),
      permissions: MANAGE,
    })
    await screen.findByRole('heading', { name: /Ordem 7/ })
    for (const name of ['Editar', 'Atualizar ficha', 'Planejar']) {
      expect(screen.queryByRole('button', { name })).toBeNull()
    }
  })
})
