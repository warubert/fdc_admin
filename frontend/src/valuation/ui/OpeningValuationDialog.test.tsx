// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import {
  conversion,
  createFakeMaterialGateway,
  failResult as materialFail,
  materialDetails,
  okResult as materialOk,
} from '../../materials/application/testing/fakeMaterialGateway'
import {
  createFakeValuationGateway,
  failResult,
  MATERIAL_ID,
  NEW_ENTRY_ID,
  openingEntry,
  okResult,
  VARIANT_ID,
} from '../application/testing/fakeValuationGateway'
import type { Result } from '../application/ports'
import type { ValuationEntry } from '../domain/valuation'
import { OpeningValuationDialog, type OpeningValuationDialogProps } from './OpeningValuationDialog'
import {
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

const withCm = () =>
  createFakeMaterialGateway({
    get: materialOk(
      materialDetails({}, [
        conversion({ unitCode: 'm', baseUnit: 'm' }),
        conversion({ unitCode: 'cm', baseUnit: 'm', factorToBase: '0.010000' }),
      ]),
    ),
  })

function props(overrides: Partial<OpeningValuationDialogProps> = {}): OpeningValuationDialogProps {
  return {
    itemKind: 'material',
    itemId: MATERIAL_ID,
    baseUnit: 'm',
    quantity: '12.5',
    onClose: vi.fn(),
    onDone: vi.fn(),
    onUncertain: vi.fn(),
    ...overrides,
  }
}

async function open(
  overrides: Partial<OpeningValuationDialogProps> = {},
  options: Parameters<typeof renderValuation>[1] = {},
) {
  const dialogProps = props(overrides)
  const rendered = await renderValuation(<OpeningValuationDialog {...dialogProps} />, {
    permissions: WRITE,
    materialGateway: withCm(),
    ...options,
  })
  return { ...rendered, dialogProps }
}

const costField = () => screen.getByRole('textbox', { name: /^Custo unitário/ })
const submit = () => screen.getByRole('button', { name: 'Valorizar' })

describe('OpeningValuationDialog', () => {
  it('material: título, saldo e unidades habilitadas (unidade-base primeiro)', async () => {
    await open()
    const dialog = await screen.findByRole('dialog', { name: 'Valorizar saldo' })
    expect(within(dialog).getByText(/12,5 m/)).toBeTruthy()
    const unit = await within(dialog).findByRole('combobox', { name: 'Unidade' })
    await waitFor(() =>
      expect(
        within(unit)
          .getAllByRole('option')
          .map((o) => o.textContent),
      ).toEqual(['Metro (m) — unidade-base', 'Centímetro (cm)']),
    )
    expect((unit as HTMLSelectElement).value).toBe('m')
    expect(screen.getByRole('textbox', { name: 'Custo unitário (R$ por m)' })).toBeTruthy()
  })

  it('o rótulo do custo acompanha a unidade escolhida', async () => {
    const { user } = await open()
    const unit = await screen.findByRole('combobox', { name: 'Unidade' })
    await screen.findByRole('option', { name: 'Centímetro (cm)' })
    await user.selectOptions(unit, 'cm')
    expect(screen.getByRole('textbox', { name: 'Custo unitário (R$ por cm)' })).toBeTruthy()
  })

  it('variante: sem campo de unidade, custo por unidade e sem consulta de unidades', async () => {
    const materialGateway = withCm()
    await open(
      { itemKind: 'variant', itemId: VARIANT_ID, baseUnit: 'unit', quantity: '8' },
      { materialGateway },
    )
    await screen.findByRole('dialog', { name: 'Valorizar saldo' })
    expect(screen.queryByRole('combobox', { name: 'Unidade' })).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Custo unitário (R$ por unidade)' })).toBeTruthy()
    expect(materialGateway.calls.get).toHaveLength(0)
  })

  it('falha ao carregar as unidades: mensagem, sem envio e nova tentativa', async () => {
    const materialGateway = createFakeMaterialGateway({ get: materialFail('network') })
    const { user } = await open({}, { materialGateway })
    expect(
      await screen.findByText('Não foi possível carregar as unidades do material.'),
    ).toBeTruthy()
    expect((submit() as HTMLButtonElement).disabled).toBe(true)
    materialGateway.respond('get', materialOk(materialDetails()))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    await screen.findByRole('combobox', { name: 'Unidade' })
    expect((submit() as HTMLButtonElement).disabled).toBe(false)
  })

  it('validação: não envia e mostra o erro do campo', async () => {
    const gw = createFakeValuationGateway()
    const { user } = await open({}, { valuationGateway: gw })
    await screen.findByRole('combobox', { name: 'Unidade' })
    await user.click(submit())
    expect(await screen.findByText('Informe o custo unitário.')).toBeTruthy()
    expect(document.activeElement).toBe(costField())
    await user.type(costField(), '1,1234567')
    await user.click(submit())
    expect(await screen.findByText('Use no máximo seis casas decimais.')).toBeTruthy()
    expect(gw.calls.openingValuation).toHaveLength(0)
  })

  it('envia um POST na unidade-base, sem unit_code, e informa o sucesso', async () => {
    const gw = createFakeValuationGateway()
    const { user, dialogProps } = await open({}, { valuationGateway: gw })
    await screen.findByRole('combobox', { name: 'Unidade' })
    await user.type(costField(), '2,5')
    await user.click(submit())
    await waitFor(() => expect(dialogProps.onDone).toHaveBeenCalledTimes(1))
    expect(gw.calls.openingValuation).toEqual([
      ['material', MATERIAL_ID, 'chave-1', { unit_cost: '2.5' }],
    ])
    expect(vi.mocked(dialogProps.onDone).mock.calls[0][0]).toMatchObject({ id: NEW_ENTRY_ID })
  })

  it('em outra unidade envia unit_code', async () => {
    const gw = createFakeValuationGateway()
    const { user, dialogProps } = await open({}, { valuationGateway: gw })
    await screen.findByRole('option', { name: 'Centímetro (cm)' })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Unidade' }), 'cm')
    await user.type(costField(), '0,0125')
    await user.click(submit())
    await waitFor(() => expect(dialogProps.onDone).toHaveBeenCalled())
    expect(gw.calls.openingValuation[0][3]).toEqual({ unit_cost: '0.0125', unit_code: 'cm' })
  })

  it('variante: envia só unit_cost', async () => {
    const gw = createFakeValuationGateway()
    const { user, dialogProps } = await open(
      { itemKind: 'variant', itemId: VARIANT_ID, baseUnit: 'unit', quantity: '8' },
      { valuationGateway: gw },
    )
    await user.type(await screen.findByRole('textbox', { name: /^Custo unitário/ }), '15')
    await user.click(submit())
    await waitFor(() => expect(dialogProps.onDone).toHaveBeenCalled())
    expect(gw.calls.openingValuation).toEqual([
      ['variant', VARIANT_ID, 'chave-1', { unit_cost: '15' }],
    ])
  })

  it('duplo clique envia um único POST', async () => {
    const pending = deferred<Result<ValuationEntry>>()
    const gw = createFakeValuationGateway({ openingValuation: () => pending.promise })
    const { user, dialogProps } = await open({}, { valuationGateway: gw })
    await screen.findByRole('combobox', { name: 'Unidade' })
    await user.type(costField(), '2,5')
    await user.dblClick(submit())
    expect(gw.calls.openingValuation).toHaveLength(1)
    pending.resolve(okResult(openingEntry()))
    await waitFor(() => expect(dialogProps.onDone).toHaveBeenCalledTimes(1))
  })

  it.each([
    ['already_valued', 'Este saldo já tem custo. Recarregue para ver o valor atual.'],
    ['no_stock', 'O item não tem saldo para valorizar. Recarregue e tente de novo.'],
    ['idempotency_key_reused', 'Esta tentativa já foi usada. Feche e tente de novo.'],
    [
      'outro_codigo',
      'Não foi possível registrar: o estado do item mudou. Recarregue e tente de novo.',
    ],
  ])('409 %s mostra a mensagem própria e mantém os dados', async (code, text) => {
    const gw = createFakeValuationGateway({ openingValuation: failResult('conflict', code) })
    const { user, dialogProps } = await open({}, { valuationGateway: gw })
    await screen.findByRole('combobox', { name: 'Unidade' })
    await user.type(costField(), '2,5')
    await user.click(submit())
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', text)
    expect((costField() as HTMLInputElement).value).toBe('2,5')
    expect(dialogProps.onDone).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog', { name: 'Valorizar saldo' })).toBeTruthy()
  })

  it('422 mostra "Confira os dados informados." e mantém os dados', async () => {
    const gw = createFakeValuationGateway({ openingValuation: failResult('validation') })
    const { user } = await open({}, { valuationGateway: gw })
    await screen.findByRole('combobox', { name: 'Unidade' })
    await user.type(costField(), '2,5')
    await user.click(submit())
    expect(await screen.findByText('Confira os dados informados.')).toBeTruthy()
    expect((costField() as HTMLInputElement).value).toBe('2,5')
  })

  it('resultado incerto: nova tentativa com a mesma chave e o mesmo corpo', async () => {
    const gw = createFakeValuationGateway({ openingValuation: failResult('network') })
    const { user, dialogProps } = await open({}, { valuationGateway: gw })
    await screen.findByRole('combobox', { name: 'Unidade' })
    await user.type(costField(), '2,5')
    await user.click(submit())
    expect(
      await screen.findByText(/Não foi possível confirmar se o saldo foi valorizado/),
    ).toBeTruthy()
    expect(dialogProps.onUncertain).toHaveBeenCalledTimes(1)
    gw.respond('openingValuation', okResult(openingEntry()))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(dialogProps.onDone).toHaveBeenCalledTimes(1))
    expect(gw.calls.openingValuation).toHaveLength(2)
    expect(gw.calls.openingValuation[1][2]).toBe(gw.calls.openingValuation[0][2])
    expect(gw.calls.openingValuation[1][3]).toEqual(gw.calls.openingValuation[0][3])
  })

  it('mudar os dados depois de uma falha gera chave nova', async () => {
    const gw = createFakeValuationGateway({ openingValuation: failResult('network') })
    const { user } = await open({}, { valuationGateway: gw })
    await screen.findByRole('combobox', { name: 'Unidade' })
    await user.type(costField(), '2,5')
    await user.click(submit())
    await screen.findByText(/Não foi possível confirmar/)
    await user.clear(costField())
    await user.type(costField(), '3')
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(gw.calls.openingValuation).toHaveLength(2))
    expect(gw.calls.openingValuation[1][2]).not.toBe(gw.calls.openingValuation[0][2])
  })

  it('nunca exibe a mensagem da API', async () => {
    const gw = createFakeValuationGateway({
      openingValuation: () =>
        ({
          ok: false,
          error: { kind: 'conflict', code: 'x', message: 'boom in english' },
        }) as never,
    })
    const { user } = await open({}, { valuationGateway: gw })
    await screen.findByRole('combobox', { name: 'Unidade' })
    await user.type(costField(), '2,5')
    await user.click(submit())
    await screen.findByRole('alert')
    expect(screen.queryByText(/boom/)).toBeNull()
  })

  it('Cancelar fecha sem enviar', async () => {
    const gw = createFakeValuationGateway()
    const { user, dialogProps } = await open({}, { valuationGateway: gw })
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(dialogProps.onClose).toHaveBeenCalledTimes(1)
    expect(gw.calls.openingValuation).toHaveLength(0)
  })
})
