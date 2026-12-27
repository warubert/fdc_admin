// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeMaterialGateway,
  failResult,
  MATERIAL_ID,
  materialDetails,
  okResult,
} from '../application/testing/fakeMaterialGateway'
import { MaterialDetailScreen } from './MaterialDetailScreen'
import {
  READ,
  renderMaterials,
  resetNavigation,
  type MaterialsNavigation,
} from './testing/renderMaterials'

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

const render = (options: Parameters<typeof renderMaterials>[1] = {}) =>
  renderMaterials(<MaterialDetailScreen />, options)

const data = () => screen.getByText('Categoria').closest('dl') as HTMLElement
const field = () =>
  screen.getByRole('textbox', { name: 'Custo unitário (R$ por m)' }) as HTMLInputElement
const save = () => screen.getByRole('button', { name: 'Salvar' }) as HTMLButtonElement

async function openEditor(user: Awaited<ReturnType<typeof render>>['user']) {
  await user.click(await screen.findByRole('button', { name: 'Editar custo' }))
}

describe('MaterialDetailScreen — custo unitário (leitura)', () => {
  it('mostra o custo por unidade-base e a data da última mudança', async () => {
    await render({ permissions: READ })
    await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })
    expect(within(data()).getByText('Custo unitário')).toBeTruthy()
    expect(within(data()).getByText('R$ 24,00 por m')).toBeTruthy()
    expect(within(data()).getByText('Atualizado em 20/12/2026, 10:00')).toBeTruthy()
  })

  it('custo nulo aparece como "Sem custo", nunca como zero', async () => {
    await render({
      permissions: READ,
      materialGateway: createFakeMaterialGateway({
        get: okResult(materialDetails({ unitCost: null, unitCostUpdatedAt: null })),
      }),
    })
    await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })
    expect(within(data()).getByText('Sem custo')).toBeTruthy()
    expect(within(data()).queryByText(/R\$/)).toBeNull()
    expect(within(data()).queryByText(/Atualizado em/)).toBeNull()
  })

  it('sem materials.manage não há "Editar custo"', async () => {
    await render({ permissions: READ })
    await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })
    expect(screen.queryByRole('button', { name: 'Editar custo' })).toBeNull()
  })
})

describe('MaterialDetailScreen — editar custo', () => {
  it('abre com o valor atual, a dica e o aviso do recebimento', async () => {
    const { user } = await render()
    await openEditor(user)
    expect(screen.getByRole('dialog', { name: 'Editar custo unitário' })).toBeTruthy()
    expect(field().value).toBe('24,00')
    expect(document.activeElement).toBe(field())
    expect(
      screen.getByText(
        'Até seis casas decimais. Ex.: 12,345678. Deixe em branco para remover o custo.',
      ),
    ).toBeTruthy()
    expect(
      screen.getByText(
        'O próximo recebimento de compra deste material substitui o valor informado aqui.',
      ),
    ).toBeTruthy()
  })

  it('envia o texto exato, recarrega o material e anuncia', async () => {
    const materialGateway = createFakeMaterialGateway()
    const { user } = await render({ materialGateway })
    await openEditor(user)
    await user.clear(field())
    await user.type(field(), '12,345678')
    materialGateway.respond(
      'get',
      okResult(
        materialDetails({ unitCost: '12.345678', unitCostUpdatedAt: '2026-12-21T13:00:00Z' }),
      ),
    )
    await user.click(save())
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(materialGateway.calls.setUnitCost).toEqual([{ id: MATERIAL_ID, unitCost: '12.345678' }])
    expect(await screen.findByText('Custo unitário atualizado.')).toBeTruthy()
    expect(await within(data()).findByText('R$ 12,345678 por m')).toBeTruthy()
    expect(materialGateway.calls.get.length).toBeGreaterThanOrEqual(2)
  })

  it('campo em branco remove o custo (envia null)', async () => {
    const materialGateway = createFakeMaterialGateway()
    const { user } = await render({ materialGateway })
    await openEditor(user)
    await user.clear(field())
    materialGateway.respond(
      'get',
      okResult(materialDetails({ unitCost: null, unitCostUpdatedAt: null })),
    )
    await user.click(save())
    await waitFor(() => expect(materialGateway.calls.setUnitCost).toHaveLength(1))
    expect(materialGateway.calls.setUnitCost[0].unitCost).toBeNull()
    expect(await screen.findByText('Custo unitário removido.')).toBeTruthy()
    expect(await within(data()).findByText('Sem custo')).toBeTruthy()
  })

  it.each([
    ['-1', 'O custo não pode ser negativo.'],
    ['1,1234567', 'Use no máximo seis casas decimais.'],
    ['1.234', 'Use vírgula para separar as casas decimais.'],
    ['abc', 'Valor inválido. Ex.: 12,50 ou 0,125.'],
  ])('valor "%s" é recusado no campo sem enviar', async (text, message) => {
    const materialGateway = createFakeMaterialGateway()
    const { user } = await render({ materialGateway })
    await openEditor(user)
    await user.clear(field())
    await user.type(field(), text)
    await user.click(save())
    expect(await screen.findByText(message)).toBeTruthy()
    expect(field().getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(field())
    expect(materialGateway.calls.setUnitCost).toHaveLength(0)
  })

  it('422 mostra o alerta e mantém o valor', async () => {
    const materialGateway = createFakeMaterialGateway({ setUnitCost: failResult('validation') })
    const { user } = await render({ materialGateway })
    await openEditor(user)
    await user.clear(field())
    await user.type(field(), '3')
    await user.click(save())
    expect(
      await screen.findByText(
        'O servidor recusou o custo. Use um valor igual ou maior que zero, com até seis casas decimais.',
      ),
    ).toBeTruthy()
    expect(field().value).toBe('3')
  })

  it('falha de rede avisa o resultado incerto, recarrega o material e não reenvia', async () => {
    const materialGateway = createFakeMaterialGateway({ setUnitCost: failResult('network') })
    const { user } = await render({ materialGateway })
    await openEditor(user)
    await user.clear(field())
    await user.type(field(), '3')
    const loads = materialGateway.calls.get.length
    await user.click(save())
    expect(
      await screen.findByText(
        'Não foi possível confirmar se o custo foi salvo. Confira antes de tentar de novo.',
      ),
    ).toBeTruthy()
    await waitFor(() => expect(materialGateway.calls.get.length).toBe(loads + 1))
    expect(materialGateway.calls.setUnitCost).toHaveLength(1)
  })

  it('404 fecha o diálogo e mostra a indisponibilidade', async () => {
    const materialGateway = createFakeMaterialGateway({ setUnitCost: failResult('not_found') })
    const { user } = await render({ materialGateway })
    await openEditor(user)
    materialGateway.respond('get', failResult('not_found'))
    await user.click(save())
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await screen.findByText('Este material não está disponível.')).toBeTruthy()
  })

  it('valor alterado pede confirmação ao cancelar; sem alteração fecha direto', async () => {
    const { user } = await render()
    await openEditor(user)
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await openEditor(user)
    await user.type(field(), '5')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
  })
})
