// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  conversion,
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

const baseOnly = () => materialDetails({}, [conversion()])
const withCm = () =>
  materialDetails({}, [conversion(), conversion({ unitCode: 'cm', factorToBase: '0.010000' })])

async function section() {
  const heading = await screen.findByRole('heading', { name: 'Unidades e conversões' })
  return within(heading.closest('section') as HTMLElement)
}

describe('seção "Unidades e conversões"', () => {
  it('mostra a base marcada, sem remover, e os fatores exatos', async () => {
    await render({
      materialGateway: createFakeMaterialGateway({
        get: okResult(
          materialDetails({}, [
            conversion({ factorToBase: '1.000000' }),
            conversion({ unitCode: 'cm', factorToBase: '0.010000' }),
          ]),
        ),
      }),
    })
    const view = await section()
    expect(view.getByText('1 m = 1 m')).toBeTruthy()
    expect(view.getByText('Unidade-base')).toBeTruthy()
    expect(view.getByText('1 cm = 0,01 m')).toBeTruthy()
    expect(view.queryByRole('button', { name: 'Remover Metro (m)' })).toBeNull()
    expect(view.getByRole('button', { name: 'Remover Centímetro (cm)' })).toBeTruthy()
  })

  it('mostra a unidade-base mesmo quando o servidor só devolve as conversões habilitadas', async () => {
    await render({
      materialGateway: createFakeMaterialGateway({
        get: okResult(
          materialDetails({}, [conversion({ unitCode: 'cm', factorToBase: '0.010000' })]),
        ),
      }),
    })
    const view = await section()
    expect(view.getByText('1 m = 1 m')).toBeTruthy()
    expect(view.getByText('Unidade-base')).toBeTruthy()
    expect(view.getByText('1 cm = 0,01 m')).toBeTruthy()
    expect(view.queryByRole('button', { name: 'Remover Metro (m)' })).toBeNull()
  })

  it('exibe fator grande sem perda de precisão', async () => {
    await render({
      materialGateway: createFakeMaterialGateway({
        get: okResult(
          materialDetails({ baseUnit: 'g' }, [
            conversion({ unitCode: 'g', baseUnit: 'g', factorToBase: '1' }),
            conversion({ unitCode: 'kg', baseUnit: 'g', factorToBase: '1000.000000' }),
          ]),
        ),
      }),
    })
    expect((await section()).getByText('1 kg = 1.000 g')).toBeTruthy()
  })

  it('habilita a unidade compatível enviando só o código', async () => {
    const gw = createFakeMaterialGateway({ get: okResult(baseOnly()) })
    const { user } = await render({ materialGateway: gw })
    await user.click((await section()).getByRole('button', { name: 'Habilitar unidade' }))
    const dialog = await screen.findByRole('dialog', { name: 'Habilitar unidade' })
    const options = within(dialog)
      .getAllByRole('option')
      .map((option) => option.textContent)
    expect(options).toEqual(['Centímetro (cm)'])
    await user.click(within(dialog).getByRole('button', { name: 'Habilitar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.addConversion).toEqual([{ id: MATERIAL_ID, unitCode: 'cm' }])
    expect(screen.getByRole('status').textContent).toBe('Unidade habilitada.')
    expect((await section()).getByText('1 cm = 0,01 m')).toBeTruthy()
    // Sem outras compatíveis, o botão some e aparece o texto.
    expect((await section()).queryByRole('button', { name: 'Habilitar unidade' })).toBeNull()
    expect(
      (await section()).getByText('Não há outras unidades compatíveis com a unidade-base.'),
    ).toBeTruthy()
  })

  it('sem unidades compatíveis mostra o texto e nenhum botão', async () => {
    await render({
      materialGateway: createFakeMaterialGateway({
        get: okResult(
          materialDetails({ baseUnit: 'unit' }, [
            conversion({ unitCode: 'unit', baseUnit: 'unit' }),
          ]),
        ),
      }),
    })
    const view = await section()
    await waitFor(() =>
      expect(view.getByText('Não há outras unidades compatíveis com a unidade-base.')).toBeTruthy(),
    )
    expect(view.queryByRole('button', { name: 'Habilitar unidade' })).toBeNull()
  })

  it('falha das unidades mostra a mensagem com nova tentativa', async () => {
    const gw = createFakeMaterialGateway({
      get: okResult(baseOnly()),
      listUnits: failResult('unavailable'),
    })
    const { user } = await render({ materialGateway: gw })
    const view = await section()
    const retry = await view.findByRole('button', { name: 'Tentar novamente' })
    gw.respond('listUnits', createFakeMaterialGateway().listUnits as never)
    await user.click(retry)
    expect(await view.findByRole('button', { name: 'Habilitar unidade' })).toBeTruthy()
  })

  it.each([
    ['conflict', 'Esta unidade já está habilitada para o material.'],
    ['validation', 'Esta unidade não é compatível com a unidade-base do material.'],
  ] as const)('%s na habilitação explica e consulta o material de novo', async (kind, text) => {
    const gw = createFakeMaterialGateway({
      get: okResult(baseOnly()),
      addConversion: failResult(kind),
    })
    const { user } = await render({ materialGateway: gw })
    await user.click((await section()).getByRole('button', { name: 'Habilitar unidade' }))
    const dialog = await screen.findByRole('dialog')
    const loads = gw.calls.get.length
    await user.click(within(dialog).getByRole('button', { name: 'Habilitar' }))
    expect(await within(dialog).findByText(text)).toBeTruthy()
    expect(gw.calls.get.length).toBeGreaterThan(loads)
  })

  it('remove com confirmação', async () => {
    const gw = createFakeMaterialGateway({ get: okResult(withCm()) })
    const { user } = await render({ materialGateway: gw })
    await user.click((await section()).getByRole('button', { name: 'Remover Centímetro (cm)' }))
    const dialog = await screen.findByRole('dialog', { name: 'Remover a unidade Centímetro (cm)?' })
    expect(
      within(dialog).getByText('Movimentos e fichas técnicas não poderão mais usar esta unidade.'),
    ).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Remover' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.removeConversion).toEqual([{ id: MATERIAL_ID, unitCode: 'cm' }])
    expect(screen.getByRole('status').textContent).toBe('Unidade removida.')
    expect((await section()).queryByText('1 cm = 0,01 m')).toBeNull()
  })

  it('409 explica o conflito e mantém a conversão', async () => {
    const gw = createFakeMaterialGateway({
      get: okResult(withCm()),
      removeConversion: failResult('conflict'),
    })
    const { user } = await render({ materialGateway: gw })
    await user.click((await section()).getByRole('button', { name: 'Remover Centímetro (cm)' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Remover' }))
    expect(
      await within(dialog).findByText(
        'Esta unidade não pode ser removida: ela é a unidade-base ou já foi usada em movimentos de estoque ou em fichas técnicas.',
      ),
    ).toBeTruthy()
    expect((await section()).getByText('1 cm = 0,01 m')).toBeTruthy()
  })

  it('resultado incerto na remoção não repete e recarrega o material', async () => {
    const gw = createFakeMaterialGateway({
      get: okResult(withCm()),
      removeConversion: failResult('network'),
    })
    const { user } = await render({ materialGateway: gw })
    await user.click((await section()).getByRole('button', { name: 'Remover Centímetro (cm)' }))
    const dialog = await screen.findByRole('dialog')
    const loads = gw.calls.get.length
    await user.click(within(dialog).getByRole('button', { name: 'Remover' }))
    expect(
      await within(dialog).findByText(
        'Não foi possível confirmar se a unidade foi removida. Confira antes de tentar de novo.',
      ),
    ).toBeTruthy()
    expect(gw.calls.removeConversion).toHaveLength(1)
    expect(gw.calls.get.length).toBeGreaterThan(loads)
  })

  it('leitura não mostra ações; material inativo mantém as ações de conversão', async () => {
    await render({
      permissions: READ,
      materialGateway: createFakeMaterialGateway({ get: okResult(withCm()) }),
    })
    const view = await section()
    expect(view.queryByRole('button', { name: 'Habilitar unidade' })).toBeNull()
    expect(view.queryByRole('button', { name: /^Remover/ })).toBeNull()
    cleanup()
    await render({
      materialGateway: createFakeMaterialGateway({
        get: okResult(
          materialDetails({ status: 'inactive' }, [
            conversion(),
            conversion({ unitCode: 'cm', factorToBase: '0.01' }),
          ]),
        ),
      }),
    })
    expect((await section()).getByRole('button', { name: 'Remover Centímetro (cm)' })).toBeTruthy()
  })
})
