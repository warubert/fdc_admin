// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failResult, okResult } from '../application/testing/fakeCategoryGateway'
import { PRODUCT_ID } from '../application/testing/fakeProductGateway'
import {
  createFakeVariantCostGateway,
  variantCosts,
} from '../application/testing/fakeVariantCostGateway'
import {
  createFakeMaterialGateway,
  material,
} from '../../materials/application/testing/fakeMaterialGateway'
import { resetNavigation, type ProductsNavigation } from './testing/renderProducts'
import {
  COST_WRITE,
  COST_WRITE_MATERIALS,
  renderCostScreen,
  SKU,
  VARIANT_ID,
} from './testing/renderCostScreen'

const navigation = vi.hoisted((): ProductsNavigation => ({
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

beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID, varianteId: VARIANT_ID }))
afterEach(cleanup)

const FABRIC_ID = '11111111-1111-4111-8111-111111111111'
const BUTTON_ID = '22222222-2222-4222-8222-222222222222'

const costGateway = (overrides = {}) =>
  createFakeVariantCostGateway({
    get: okResult(variantCosts({ variantId: VARIANT_ID, ...overrides })),
  })

const summary = () => screen.getByRole('region', { name: 'Resumo dos custos' })
const value = (label: string) =>
  within(summary()).getByText(label).nextElementSibling?.textContent ?? ''

describe('VariantCostScreen — leitura', () => {
  it('mostra o cabeçalho, os materiais e os valores calculados pelo servidor', async () => {
    const variantCostGateway = costGateway()
    await renderCostScreen({ variantCostGateway })
    expect(await screen.findByRole('heading', { level: 1, name: SKU })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar ao produto' }).getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}`,
    )
    const table = await screen.findByRole('table', { name: 'Materiais da ficha' })
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Material', 'Quantidade', 'Custo unitário', 'Custo'])
    const row = within(table).getByText('Tecido algodão').closest('tr') as HTMLElement
    expect(within(row).getByText('1,5 m')).toBeTruthy()
    expect(within(row).getByText('R$ 20,00 por m')).toBeTruthy()
    expect(within(row).getByText('R$ 30,00')).toBeTruthy()
    expect(value('Custo dos materiais')).toBe('R$ 30,00')
    expect(value('Perda (10,00%)')).toBe('R$ 3,00')
    expect(value('Mão de obra')).toBe('R$ 12,00')
    expect(value('Máquina')).toBe('R$ 3,20')
    expect(value('Custo total')).toBe('R$ 48,20')
    expect(value('Preço de venda')).toBe('R$ 89,90')
    expect(value('Margem')).toBe('R$ 41,70')
    expect(value('Margem %')).toBe('46,38%')
    expect(variantCostGateway.calls.get[0].variantId).toBe(VARIANT_ID)
  })

  it('material sem custo: aviso com link, totais "Não calculado" e nunca zero', async () => {
    await renderCostScreen({
      permissions: ['catalog.products.read', 'materials.read'],
      variantCostGateway: costGateway({
        lines: [
          {
            materialId: FABRIC_ID,
            materialName: 'Tecido algodão',
            baseUnit: 'm',
            quantity: '1.5',
            unitCost: null,
            cost: null,
          },
        ],
        materialsCost: null,
        lossCost: null,
        totalCost: null,
        margin: null,
        marginPercent: null,
        materialsWithoutCost: [FABRIC_ID],
      }),
    })
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('Há materiais sem custo unitário.')
    expect(within(alert).getByRole('link', { name: 'Tecido algodão' }).getAttribute('href')).toBe(
      `/materiais/${FABRIC_ID}`,
    )
    expect(value('Custo dos materiais')).toBe('Não calculado')
    expect(value('Custo total')).toBe('Não calculado')
    expect(value('Margem')).toBe('Não calculado')
    expect(value('Margem %')).toBe('Não calculado')
    const table = screen.getByRole('table', { name: 'Materiais da ficha' })
    expect(within(table).getByText('Sem custo')).toBeTruthy()
    expect(screen.queryByText('R$ 0,00')).toBeNull()
  })

  it('sem materials.read o aviso mostra o nome sem link', async () => {
    await renderCostScreen({
      variantCostGateway: costGateway({
        materialsWithoutCost: [FABRIC_ID],
        totalCost: null,
        margin: null,
        marginPercent: null,
      }),
    })
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('Tecido algodão')).toBeTruthy()
    expect(within(alert).queryByRole('link')).toBeNull()
  })

  it('margem negativa e variante sem preço', async () => {
    await renderCostScreen({
      variantCostGateway: costGateway({ margin: '-5.30', marginPercent: '-5.90' }),
    })
    await screen.findByRole('region', { name: 'Resumo dos custos' })
    expect(value('Margem')).toBe('−R$ 5,30')
    expect(value('Margem %')).toBe('−5,90%')
    cleanup()
    await renderCostScreen({
      variantCostGateway: costGateway({
        effectivePrice: null,
        margin: null,
        marginPercent: null,
      }),
    })
    await screen.findByRole('region', { name: 'Resumo dos custos' })
    expect(value('Preço de venda')).toBe('Sem preço')
    expect(value('Margem %')).toBe('Não calculado')
  })

  it('ficha vazia', async () => {
    await renderCostScreen()
    expect(await screen.findByText('Nenhum material na ficha.')).toBeTruthy()
  })

  it('falha na consulta mostra a mensagem e tenta de novo', async () => {
    const variantCostGateway = createFakeVariantCostGateway({ get: failResult('network') })
    const { user } = await renderCostScreen({ variantCostGateway })
    expect(
      await screen.findByText(
        'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
      ),
    ).toBeTruthy()
    variantCostGateway.respond('get', okResult(variantCosts({ variantId: VARIANT_ID })))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('table', { name: 'Materiais da ficha' })).toBeTruthy()
  })

  it('sem catalog.products.write não há "Editar ficha"', async () => {
    await renderCostScreen({ variantCostGateway: costGateway() })
    await screen.findByRole('table', { name: 'Materiais da ficha' })
    expect(screen.queryByRole('button', { name: 'Editar ficha' })).toBeNull()
  })

  it('sem catalog.products.read nega o acesso e não consulta', async () => {
    const variantCostGateway = costGateway()
    await renderCostScreen({ permissions: ['materials.read'], variantCostGateway })
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(variantCostGateway.calls.get).toHaveLength(0)
  })
})

type Rendered = Awaited<ReturnType<typeof renderCostScreen>>

async function openEditor(user: Rendered['user']) {
  await user.click(await screen.findByRole('button', { name: 'Editar ficha' }))
  return screen.getByRole('dialog', { name: 'Editar ficha de custos' })
}

const box = (name: string | RegExp) => screen.getByRole('textbox', { name }) as HTMLInputElement

describe('VariantCostScreen — edição', () => {
  it('abre com os valores atuais e salva a ficha inteira, recarregando os custos', async () => {
    const variantCostGateway = costGateway()
    const { user } = await renderCostScreen({ permissions: COST_WRITE, variantCostGateway })
    await openEditor(user)
    expect(box('Quantidade de Tecido algodão (m)').value).toBe('1,5')
    expect(box('Mão de obra (R$ por peça)').value).toBe('12,00')
    expect(box('Máquina (R$ por peça)').value).toBe('3,20')
    expect(box('Perda (%)').value).toBe('10,00')
    await user.clear(box('Quantidade de Tecido algodão (m)'))
    await user.type(box('Quantidade de Tecido algodão (m)'), '2,25')
    await user.clear(box('Mão de obra (R$ por peça)'))
    await user.type(box('Mão de obra (R$ por peça)'), '15')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(variantCostGateway.calls.save).toEqual([
      {
        variantId: VARIANT_ID,
        input: {
          materials: [{ materialId: FABRIC_ID, quantity: '2.25' }],
          laborCost: '15',
          machineCost: '3.20',
          lossPercent: '10.00',
        },
      },
    ])
    expect(await screen.findByText('Ficha de custos salva.')).toBeTruthy()
    await waitFor(() => expect(variantCostGateway.calls.get).toHaveLength(2))
  })

  it('com materials.read inclui material ativo ao fim e remove linha', async () => {
    const variantCostGateway = costGateway()
    const materialGateway = createFakeMaterialGateway({
      list: okResult([
        material({ id: FABRIC_ID, name: 'Tecido algodão' }),
        material({ id: BUTTON_ID, name: 'Botão', baseUnit: 'unit' }),
      ]),
    })
    const { user } = await renderCostScreen({
      permissions: COST_WRITE_MATERIALS,
      variantCostGateway,
      materialGateway,
    })
    await openEditor(user)
    const picker = (await screen.findByRole('combobox', {
      name: 'Material a incluir',
    })) as HTMLSelectElement
    // O material já presente na ficha não aparece entre as opções.
    expect(within(picker).queryByRole('option', { name: 'Tecido algodão (m)' })).toBeNull()
    await user.selectOptions(picker, BUTTON_ID)
    await user.click(screen.getByRole('button', { name: 'Incluir' }))
    await user.type(box('Quantidade de Botão (un)'), '4')
    await user.click(screen.getByRole('button', { name: 'Remover Tecido algodão' }))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(variantCostGateway.calls.save).toHaveLength(1))
    expect(variantCostGateway.calls.save[0].input.materials).toEqual([
      { materialId: BUTTON_ID, quantity: '4' },
    ])
    expect(materialGateway.calls.list[0]).toMatchObject({ status: 'active', limit: 100 })
  })

  it('sem materials.read não oferece incluir e explica o motivo', async () => {
    const materialGateway = createFakeMaterialGateway()
    const { user } = await renderCostScreen({
      permissions: COST_WRITE,
      variantCostGateway: costGateway(),
      materialGateway,
    })
    await openEditor(user)
    expect(screen.queryByRole('combobox', { name: 'Material a incluir' })).toBeNull()
    expect(
      screen.getByText(
        'Para incluir materiais, é preciso também a permissão de leitura de materiais.',
      ),
    ).toBeTruthy()
    expect(materialGateway.calls.list).toHaveLength(0)
  })

  it('valores inválidos bloqueiam o envio com mensagens nos campos', async () => {
    const variantCostGateway = costGateway()
    const { user } = await renderCostScreen({ permissions: COST_WRITE, variantCostGateway })
    await openEditor(user)
    await user.clear(box('Quantidade de Tecido algodão (m)'))
    await user.type(box('Quantidade de Tecido algodão (m)'), '0')
    await user.clear(box('Perda (%)'))
    await user.type(box('Perda (%)'), '101')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('A quantidade precisa ser maior que zero.')).toBeTruthy()
    expect(screen.getByText('A perda vai de 0 a 100%.')).toBeTruthy()
    expect(box('Quantidade de Tecido algodão (m)').getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(box('Quantidade de Tecido algodão (m)'))
    expect(variantCostGateway.calls.save).toHaveLength(0)
  })

  it('422 mostra o alerta e mantém os dados', async () => {
    const variantCostGateway = costGateway()
    variantCostGateway.respond('save', failResult('validation'))
    const { user } = await renderCostScreen({ permissions: COST_WRITE, variantCostGateway })
    await openEditor(user)
    await user.clear(box('Máquina (R$ por peça)'))
    await user.type(box('Máquina (R$ por peça)'), '7')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(
      await screen.findByText('O servidor recusou a ficha. Revise as quantidades e os valores.'),
    ).toBeTruthy()
    expect(box('Máquina (R$ por peça)').value).toBe('7')
  })

  it('falha de rede avisa o resultado incerto e recarrega os custos sem reenviar', async () => {
    const variantCostGateway = costGateway()
    variantCostGateway.respond('save', failResult('network'))
    const { user } = await renderCostScreen({ permissions: COST_WRITE, variantCostGateway })
    await openEditor(user)
    await user.clear(box('Máquina (R$ por peça)'))
    await user.type(box('Máquina (R$ por peça)'), '7')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(
      await screen.findByText(
        'Não foi possível confirmar se a ficha foi salva. Confira os custos antes de tentar de novo.',
      ),
    ).toBeTruthy()
    await waitFor(() => expect(variantCostGateway.calls.get).toHaveLength(2))
    expect(variantCostGateway.calls.save).toHaveLength(1)
  })

  it('alteração não salva pede confirmação ao cancelar', async () => {
    const { user } = await renderCostScreen({
      permissions: COST_WRITE,
      variantCostGateway: costGateway(),
    })
    await openEditor(user)
    await user.type(box('Mão de obra (R$ por peça)'), '1')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
  })
})
