// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeVariantGateway,
  variant,
} from '../../catalog/application/testing/fakeVariantGateway'
import { okResult as catalogOk } from '../../catalog/application/testing/fakeCategoryGateway'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  incompleteVariantCost,
  NEW_STANDARD_COST_ID,
  noSpecificationVariantCost,
  PRODUCT_ID,
  standardCost,
  standardCostSummary,
  variantCost,
  VARIANT_ID,
} from '../application/testing/costingFixtures'
import {
  createFakeVariantCostGateway,
  failResult,
  okResult,
} from '../application/testing/fakeVariantCostGateway'
import type { StandardCost, VariantCost } from '../domain/variantCost'
import { VariantCostScreen } from './VariantCostScreen'
import {
  ALL,
  COSTING_READ,
  renderCosting,
  resetNavigation,
  type CostingNavigation,
} from './testing/renderCosting'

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

async function render(
  cost: VariantCost,
  options: Parameters<typeof renderCosting>[1] & {
    gateway?: ReturnType<typeof createFakeVariantCostGateway>
  } = {},
) {
  const variantCostGateway =
    options.gateway ?? createFakeVariantCostGateway({ getVariantCost: okResult(cost) })
  const rendered = await renderCosting(<VariantCostScreen />, {
    permissions: ALL,
    ...options,
    variantCostGateway,
  })
  await screen.findByRole('region', { name: 'Preço e margem' })
  return { ...rendered, variantCostGateway }
}

const fixButton = () => screen.getByRole('button', { name: 'Fixar custo padrão' })

describe('VariantCostScreen — fixar custo padrão: disponibilidade', () => {
  it('sem costing.manage não mostra o botão', async () => {
    await render(variantCost(), { permissions: COSTING_READ })
    expect(screen.queryByRole('button', { name: 'Fixar custo padrão' })).toBeNull()
  })

  it('com estimativa completa e variante ativa o botão está habilitado', async () => {
    await render(variantCost())
    expect((fixButton() as HTMLButtonElement).disabled).toBe(false)
  })

  it('estimativa incompleta: desabilitado com o motivo', async () => {
    await render(incompleteVariantCost())
    expect((fixButton() as HTMLButtonElement).disabled).toBe(true)
    expect(
      screen.getByText('Resolva as pendências do custo para fixar o custo padrão.'),
    ).toBeTruthy()
  })

  it('sem ficha vigente: desabilitado com o motivo', async () => {
    await render(noSpecificationVariantCost())
    expect((fixButton() as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText('Sem ficha técnica vigente, não há custo para fixar.')).toBeTruthy()
  })

  it('variante arquivada: desabilitado com o motivo', async () => {
    await render(variantCost({ variantStatus: 'archived' }), {
      variantGateway: createFakeVariantGateway({
        list: catalogOk([variant({ id: VARIANT_ID, productId: PRODUCT_ID, status: 'archived' })]),
      }),
    })
    expect((fixButton() as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText('Variante arquivada não recebe custo padrão.')).toBeTruthy()
  })
})

describe('VariantCostScreen — fixar custo padrão: envio', () => {
  it('abre a confirmação com o total e o SKU, e fixa com um único POST mesmo com duplo clique', async () => {
    const gate = deferred<Result<StandardCost>>()
    const variantCostGateway = createFakeVariantCostGateway({
      getVariantCost: okResult(variantCost()),
      fixStandardCost: () => gate.promise,
    })
    const { user } = await render(variantCost(), { gateway: variantCostGateway })
    await user.click(fixButton())
    const dialog = screen.getByRole('dialog', { name: 'Fixar custo padrão' })
    expect(
      within(dialog).getByText(
        'Fixar o custo estimado de R$ 19,100000 como custo padrão de CAM-AZUL-M?',
      ),
    ).toBeTruthy()
    const confirm = within(dialog).getByRole('button', { name: 'Fixar' })
    await user.dblClick(confirm)
    expect(variantCostGateway.calls.fixStandardCost).toEqual([[VARIANT_ID, 'chave-1']])
    gate.resolve(okResult(standardCost({ id: NEW_STANDARD_COST_ID })))
    expect(await screen.findByText('Custo padrão fixado.')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(variantCostGateway.calls.fixStandardCost).toHaveLength(1)
  })

  it('depois de fixar recarrega o custo e o histórico', async () => {
    const { user, variantCostGateway } = await render(variantCost())
    await waitFor(() => expect(variantCostGateway.calls.listStandardCosts).toHaveLength(1))
    expect(variantCostGateway.calls.getVariantCost).toHaveLength(1)
    await user.click(fixButton())
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Fixar' }))
    await screen.findByText('Custo padrão fixado.')
    await waitFor(() => expect(variantCostGateway.calls.getVariantCost).toHaveLength(2))
    expect(variantCostGateway.calls.listStandardCosts).toHaveLength(2)
  })

  it('Cancelar fecha o diálogo sem enviar', async () => {
    const { user, variantCostGateway } = await render(variantCost())
    await user.click(fixButton())
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(variantCostGateway.calls.fixStandardCost).toHaveLength(0)
  })
})

describe('VariantCostScreen — fixar custo padrão: recusas', () => {
  it.each([
    [
      'incomplete_estimate',
      'O custo ficou incompleto. Recarregue o custo e resolva as pendências.',
    ],
    ['no_current_specification', 'A variante não tem mais ficha técnica vigente.'],
    ['archived_variant', 'A variante foi arquivada.'],
    ['idempotency_key_reused', 'Esta tentativa já foi usada. Feche e tente de novo.'],
  ] as const)('409 %s mostra a mensagem própria e "Recarregar custo"', async (code, text) => {
    const variantCostGateway = createFakeVariantCostGateway({
      getVariantCost: okResult(variantCost()),
      fixStandardCost: failResult('conflict', code),
    })
    const { user } = await render(variantCost(), { gateway: variantCostGateway })
    await user.click(fixButton())
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Fixar' }))
    expect((await within(dialog).findByRole('alert')).textContent).toBe(text)
    await user.click(within(dialog).getByRole('button', { name: 'Recarregar custo' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(variantCostGateway.calls.getVariantCost).toHaveLength(2))
    expect(variantCostGateway.calls.fixStandardCost).toHaveLength(1)
  })

  it('resultado incerto oferece "Tentar de novo" com a mesma chave e sem repetir sozinho', async () => {
    const variantCostGateway = createFakeVariantCostGateway({
      getVariantCost: okResult(variantCost()),
      fixStandardCost: failResult('network'),
    })
    const { user } = await render(variantCost(), { gateway: variantCostGateway })
    await user.click(fixButton())
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Fixar' }))
    expect((await within(dialog).findByRole('alert')).textContent).toBe(
      'Não foi possível confirmar se o custo padrão foi fixado.',
    )
    expect(variantCostGateway.calls.fixStandardCost).toHaveLength(1)
    variantCostGateway.respond('fixStandardCost', okResult(standardCost()))
    await user.click(within(dialog).getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Custo padrão fixado.')).toBeTruthy()
    expect(variantCostGateway.calls.fixStandardCost).toEqual([
      [VARIANT_ID, 'chave-1'],
      [VARIANT_ID, 'chave-1'],
    ])
  })

  it('nunca mostra a mensagem da API', async () => {
    const variantCostGateway = createFakeVariantCostGateway({
      getVariantCost: okResult(variantCost()),
      fixStandardCost: failResult('validation'),
    })
    const { user } = await render(variantCost(), { gateway: variantCostGateway })
    await user.click(fixButton())
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Fixar' }))
    expect((await within(dialog).findByRole('alert')).textContent).toBe(
      'Confira os dados informados.',
    )
  })
})

describe('VariantCostScreen — custo padrão vigente', () => {
  it('mostra o padrão vigente da variante', async () => {
    await render(
      variantCost({
        currentStandardCost: standardCostSummary({
          totalCost: '18.500000',
          specificationVersionNumber: 2,
        }),
      }),
    )
    const section = screen.getByRole('region', { name: 'Custo padrão vigente' })
    expect(within(section).getByText('Custo padrão: R$ 18,500000')).toBeTruthy()
    expect(within(section).getByText('Ficha versão 2')).toBeTruthy()
  })
})
