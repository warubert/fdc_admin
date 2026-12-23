// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { okResult as catalogOk } from '../../catalog/application/testing/fakeCategoryGateway'
import {
  createFakeVariantGateway,
  variant,
} from '../../catalog/application/testing/fakeVariantGateway'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import {
  createFakeProductionGateway,
  failResult,
  okResult,
} from '../application/testing/fakeProductionGateway'
import { order, orderSummary, ORDER_ID } from '../application/testing/productionFixtures'
import { VariantOrdersScreen } from './VariantOrdersScreen'
import {
  ALL,
  PRODUCT_ID,
  READ,
  renderProduction,
  resetNavigation,
  VARIANT_ID,
  type ProductionNavigation,
} from './testing/renderProduction'

const navigation = vi.hoisted((): ProductionNavigation => ({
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

beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID, varianteId: VARIANT_ID }))
afterEach(cleanup)

const PERMISSIONS = ['production.read', 'production.manage', 'catalog.products.read']

describe('VariantOrdersScreen', () => {
  it('mostra "Produção de {SKU}", consulta pela variante e leva o contexto nos links', async () => {
    const productionGateway = createFakeProductionGateway({
      listOrders: okResult([orderSummary({ id: ORDER_ID, number: 7 })]),
    })
    await renderProduction(<VariantOrdersScreen />, { productionGateway, permissions: PERMISSIONS })
    expect(await screen.findByRole('heading', { name: 'Produção de CAM-AZUL-M' })).toBeTruthy()
    const link = await screen.findByRole('link', { name: 'Ordem 7' })
    expect(link.getAttribute('href')).toBe(
      `/producao/${ORDER_ID}?produto=${PRODUCT_ID}&variante=${VARIANT_ID}`,
    )
    expect(productionGateway.calls.listOrders[0][0]).toMatchObject({
      variantId: VARIANT_ID,
      limit: 25,
      offset: 0,
    })
    expect(screen.getByRole('link', { name: /Voltar ao produto/ }).getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}`,
    )
  })

  it('"Nova ordem" só com production.manage', async () => {
    await renderProduction(<VariantOrdersScreen />, {
      permissions: ['production.read', 'catalog.products.read'],
    })
    await screen.findByText('Nenhuma ordem encontrada.')
    expect(screen.queryByRole('button', { name: 'Nova ordem' })).toBeNull()
  })

  it('variante arquivada esconde "Nova ordem" e avisa', async () => {
    await renderProduction(<VariantOrdersScreen />, {
      permissions: PERMISSIONS,
      variantGateway: createFakeVariantGateway({
        list: catalogOk([variant({ id: VARIANT_ID, productId: PRODUCT_ID, status: 'archived' })]),
      }),
    })
    await screen.findByText('Nenhuma ordem encontrada.')
    expect(screen.queryByRole('button', { name: 'Nova ordem' })).toBeNull()
    expect(screen.getByText('Variante arquivada não recebe novas ordens.')).toBeTruthy()
  })

  it('variante inexistente mostra mensagem neutra', async () => {
    await renderProduction(<VariantOrdersScreen />, {
      permissions: PERMISSIONS,
      variantGateway: createFakeVariantGateway({ list: catalogOk([]) }),
    })
    expect(await screen.findByText(/não está disponível/)).toBeTruthy()
  })

  it('sem production.read nada é consultado', async () => {
    const productionGateway = createFakeProductionGateway()
    await renderProduction(<VariantOrdersScreen />, {
      productionGateway,
      permissions: ['catalog.products.read'],
    })
    expect(await screen.findByText(/não tem permissão/)).toBeTruthy()
    for (const calls of Object.values(productionGateway.calls)) expect(calls).toHaveLength(0)
  })

  describe('diálogo "Nova ordem"', () => {
    async function open(productionGateway = createFakeProductionGateway()) {
      const rendered = await renderProduction(<VariantOrdersScreen />, {
        productionGateway,
        permissions: ALL,
      })
      await screen.findByText('Nenhuma ordem encontrada.')
      await rendered.user.click(await screen.findByRole('button', { name: 'Nova ordem' }))
      return { ...rendered, productionGateway }
    }

    it('valida a quantidade antes de enviar', async () => {
      const { user, productionGateway } = await open()
      await user.click(screen.getByRole('button', { name: 'Criar ordem' }))
      expect(await screen.findByText(/Informe a quantidade/)).toBeTruthy()
      await user.type(screen.getByLabelText('Quantidade'), '0')
      await user.click(screen.getByRole('button', { name: 'Criar ordem' }))
      expect(await screen.findByText(/entre 1 e 1\.000\.000/)).toBeTruthy()
      await user.clear(screen.getByLabelText('Quantidade'))
      await user.type(screen.getByLabelText('Quantidade'), '1,5')
      await user.click(screen.getByRole('button', { name: 'Criar ordem' }))
      expect(await screen.findByText(/apenas números inteiros/)).toBeTruthy()
      expect(productionGateway.calls.createOrder).toHaveLength(0)
    })

    it('cria a ordem com prazo e observação e navega à página dela', async () => {
      const productionGateway = createFakeProductionGateway({
        createOrder: okResult(order({ id: ORDER_ID })),
      })
      const { user } = await open(productionGateway)
      await user.type(screen.getByLabelText('Quantidade'), '10')
      await user.type(screen.getByLabelText(/Prazo/), '2026-12-31')
      await user.type(screen.getByLabelText(/Observação/), '  Urgente  ')
      await user.click(screen.getByRole('button', { name: 'Criar ordem' }))
      await waitFor(() => expect(productionGateway.calls.createOrder).toHaveLength(1))
      expect(productionGateway.calls.createOrder[0]).toEqual([
        'chave-1',
        { variantId: VARIANT_ID, quantity: 10, dueDate: '2026-12-31', note: 'Urgente' },
      ])
      await waitFor(() =>
        expect(navigation.router.push).toHaveBeenCalledWith(
          `/producao/${ORDER_ID}?produto=${PRODUCT_ID}&variante=${VARIANT_ID}`,
        ),
      )
    })

    it.each([
      ['archived_variant', /variante está arquivada/],
      ['no_current_specification', /não tem ficha técnica aprovada/],
      ['idempotency_key_reused', /já foi usado com outros dados/],
    ] as const)('409 %s mantém os dados no diálogo', async (code, message) => {
      const productionGateway = createFakeProductionGateway({
        createOrder: failResult('conflict', code),
      })
      const { user } = await open(productionGateway)
      await user.type(screen.getByLabelText('Quantidade'), '10')
      await user.click(screen.getByRole('button', { name: 'Criar ordem' }))
      const dialog = await screen.findByRole('dialog')
      expect((await within(dialog).findByRole('alert')).textContent).toMatch(message)
      expect((screen.getByLabelText('Quantidade') as HTMLInputElement).value).toBe('10')
      expect(navigation.router.push).not.toHaveBeenCalled()
    })

    it('duplo clique gera um único POST', async () => {
      const slow = deferred<ReturnType<typeof okResult>>()
      const productionGateway = createFakeProductionGateway({
        createOrder: () => slow.promise as never,
      })
      const { user } = await open(productionGateway)
      await user.type(screen.getByLabelText('Quantidade'), '10')
      const submit = screen.getByRole('button', { name: 'Criar ordem' })
      await user.dblClick(submit)
      expect(productionGateway.calls.createOrder).toHaveLength(1)
      slow.resolve(okResult(order({ id: ORDER_ID })))
      await waitFor(() => expect(navigation.router.push).toHaveBeenCalled())
    })

    it('falha de rede: "Tentar de novo" reutiliza a mesma chave', async () => {
      const productionGateway = createFakeProductionGateway({
        createOrder: failResult('network'),
      })
      const { user } = await open(productionGateway)
      await user.type(screen.getByLabelText('Quantidade'), '10')
      await user.click(screen.getByRole('button', { name: 'Criar ordem' }))
      const dialog = await screen.findByRole('dialog')
      expect((await within(dialog).findByRole('alert')).textContent).toMatch(
        /Não foi possível confirmar o resultado/,
      )
      productionGateway.respond('createOrder', okResult(order({ id: ORDER_ID })))
      await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
      await waitFor(() => expect(productionGateway.calls.createOrder).toHaveLength(2))
      const [first, second] = productionGateway.calls.createOrder
      expect(second[0]).toBe(first[0])
      expect(second[1]).toEqual(first[1])
    })

    it('alterar os dados depois da falha gera chave nova', async () => {
      const productionGateway = createFakeProductionGateway({
        createOrder: failResult('network'),
      })
      const { user } = await open(productionGateway)
      await user.type(screen.getByLabelText('Quantidade'), '10')
      await user.click(screen.getByRole('button', { name: 'Criar ordem' }))
      await screen.findByRole('button', { name: 'Tentar de novo' })
      await user.type(screen.getByLabelText('Quantidade'), '5')
      await user.click(screen.getByRole('button', { name: /Criar ordem|Tentar de novo/ }))
      await waitFor(() => expect(productionGateway.calls.createOrder).toHaveLength(2))
      expect(productionGateway.calls.createOrder[1][0]).not.toBe(
        productionGateway.calls.createOrder[0][0],
      )
    })
  })
})

void READ

describe('VariantOrdersScreen — relatórios desta variante', () => {
  const CONTEXT = `?variante=${VARIANT_ID}&produto=${PRODUCT_ID}`
  const section = async () =>
    within(await screen.findByRole('region', { name: 'Relatórios desta variante' }))

  it('com custo e produção oferece os três relatórios filtrados', async () => {
    await renderProduction(<VariantOrdersScreen />, {
      permissions: [...PERMISSIONS, 'costing.read'],
    })
    const links = (await section()).getAllByRole('link')
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Produção desta variante', `/producao/relatorio${CONTEXT}`],
      ['Custo das ordens encerradas', `/custos/relatorios/ordens${CONTEXT}`],
      ['Custo por variante', `/custos/relatorios/variantes${CONTEXT}`],
    ])
  })

  it('sem costing.read oferece só a produção', async () => {
    await renderProduction(<VariantOrdersScreen />, { permissions: PERMISSIONS })
    const links = (await section()).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Produção desta variante'])
  })
})
