// @vitest-environment jsdom
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred, ok } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  effectiveOverheadRate,
  overheadRate,
  overheadRates,
  REFERENCE_DATE,
} from '../application/testing/costingFixtures'
import {
  createFakeOverheadRateGateway,
  failResult,
  okResult,
  paginate,
  type FakeOverheadRateGateway,
} from '../application/testing/fakeOverheadRateGateway'
import type { EffectiveOverheadRate, OverheadRate } from '../domain/overheadRate'
import { OverheadScreen } from './OverheadScreen'
import {
  COSTING_MANAGE,
  COSTING_READ,
  renderCosting,
  resetNavigation,
  type CostingNavigation,
} from './testing/renderCosting'
import { renderWithTwoStores, switchToBeta, twoStores } from './testing/twoStores'

const navigation = vi.hoisted((): CostingNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/custos/overhead',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { pathname: '/custos/overhead' }))
afterEach(cleanup)

const ENDED = overheadRate({ id: 'r-ended', effectiveFrom: '2026-01-01', hourlyRate: '10.000000' })
const CURRENT = overheadRate({
  id: 'r-current',
  effectiveFrom: '2026-06-01',
  hourlyRate: '12.500000',
})
const CANCELLED = overheadRate({
  id: 'r-cancelled',
  effectiveFrom: '2026-09-01',
  hourlyRate: '15.000000',
  status: 'cancelled',
  cancelledAt: '2026-12-10T12:00:00Z',
})
const FUTURE = overheadRate({
  id: 'r-future',
  effectiveFrom: '2027-01-01',
  hourlyRate: '20.000000',
})
const HISTORY = [ENDED, CURRENT, CANCELLED, FUTURE]

const withHistory = (rates: OverheadRate[] = HISTORY, effective: OverheadRate | null = CURRENT) =>
  createFakeOverheadRateGateway({
    listOverheadRates: paginate(rates),
    getEffectiveOverheadRate: okResult(effectiveOverheadRate(effective, REFERENCE_DATE)),
  })

const render = (
  gateway: FakeOverheadRateGateway = withHistory(),
  options: Parameters<typeof renderCosting>[1] = {},
) =>
  renderCosting(<OverheadScreen />, {
    permissions: COSTING_MANAGE,
    overheadRateGateway: gateway,
    ...options,
  })

const rowOf = (name: RegExp | string) => {
  const table = screen.getByRole('table')
  const row = within(table)
    .getAllByRole('row')
    .find((candidate) => within(candidate).queryByText(name))
  if (!row) throw new Error(`linha ${String(name)} não encontrada`)
  return row
}

describe('OverheadScreen — leitura', () => {
  it('mostra a taxa vigente com a data, a nota sobre máquinas e o histórico', async () => {
    await render()
    expect(
      await screen.findByText(
        'Taxa vigente hoje: R$ 12,500000 por hora de mão de obra direta (desde 01/06/2026)',
      ),
    ).toBeTruthy()
    expect(
      screen.getByText(/Não inclua depreciação, energia e manutenção das máquinas cadastradas/),
    ).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Taxa de overhead' })).toBeTruthy()
    expect(await screen.findByRole('table')).toBeTruthy()
  })

  it('sem taxa vigente', async () => {
    await render(withHistory([], null))
    expect(await screen.findByText('Nenhuma taxa de overhead vigente.')).toBeTruthy()
    expect(await screen.findByText('Nenhuma taxa cadastrada.')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('histórico com situação, fim derivado e cancelamento só na futura', async () => {
    await render()
    await screen.findByRole('table')
    expect(within(rowOf(/10,000000/)).getByText('Encerrada')).toBeTruthy()
    expect(
      within(rowOf(/10,000000/)).getByText('01/06/2026', { selector: 'td[data-label="Fim"]' }),
    ).toBeTruthy()
    expect(within(rowOf(/12,500000/)).getByText('Vigente')).toBeTruthy()
    // O fim da vigente é o início da próxima taxa ativa; a cancelada é pulada.
    expect(
      within(rowOf(/12,500000/)).getByText('01/01/2027', { selector: 'td[data-label="Fim"]' }),
    ).toBeTruthy()
    const cancelled = rowOf(/15,000000/)
    expect(within(cancelled).getByText('Cancelada')).toBeTruthy()
    expect(within(cancelled).getByText(/10\/12\/2026/)).toBeTruthy()
    expect(within(cancelled).getByText('—', { selector: 'td[data-label="Fim"]' })).toBeTruthy()
    const future = rowOf(/20,000000/)
    expect(within(future).getByText('Futura')).toBeTruthy()
    expect(within(future).getByText('Sem fim')).toBeTruthy()
    const buttons = screen.getAllByRole('button', { name: /^Cancelar taxa de/ })
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Cancelar taxa de 01/01/2027',
    ])
  })

  it('a data de hoje vem do servidor, não do relógio', async () => {
    await render(
      createFakeOverheadRateGateway({
        listOverheadRates: paginate([ENDED, FUTURE]),
        // Para o servidor hoje já é 2027-01-01: a taxa "futura" do relógio deixou de ser futura.
        getEffectiveOverheadRate: okResult(effectiveOverheadRate(FUTURE, '2027-01-01')),
      }),
    )
    await screen.findByRole('table')
    expect(within(rowOf(/20,000000/)).getByText('Vigente')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Cancelar taxa de/ })).toBeNull()
  })

  it('leitura sem costing.manage: sem "Incluir taxa" nem "Cancelar taxa"', async () => {
    await render(withHistory(), { permissions: COSTING_READ })
    await screen.findByRole('table')
    expect(screen.queryByRole('button', { name: 'Incluir taxa' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Cancelar taxa/ })).toBeNull()
    expect(screen.queryByRole('columnheader', { name: 'Ações' })).toBeNull()
  })

  it('paginação de 25: próxima página leva a ?pagina=2 e a última linha tem fim desconhecido', async () => {
    const all = overheadRates(30).map((rate, index) =>
      overheadRate({ ...rate, effectiveFrom: `2026-01-${String(index + 1).padStart(2, '0')}` }),
    )
    const gw = withHistory(all, null)
    const { user } = await render(gw, { permissions: COSTING_READ })
    await screen.findByRole('table')
    expect(gw.calls.listOverheadRates[0][0]).toEqual({ limit: 25, offset: 0 })
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(26)
    const last = within(screen.getByRole('table')).getAllByRole('row')[25]
    expect(within(last).getByText('—', { selector: 'td[data-label="Fim"]' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /Próxima página/ }))
    expect(navigation.router.push).toHaveBeenCalledWith('/custos/overhead?pagina=2')
  })

  it('?pagina=2 consulta o deslocamento 25; página inválida volta à primeira', async () => {
    resetNavigation(navigation, { pathname: '/custos/overhead', query: 'pagina=2' })
    const gw = withHistory(overheadRates(30), null)
    await render(gw, { permissions: COSTING_READ })
    await waitFor(() =>
      expect(gw.calls.listOverheadRates[0]?.[0]).toEqual({ limit: 25, offset: 25 }),
    )
    cleanup()
    resetNavigation(navigation, { pathname: '/custos/overhead', query: 'pagina=abc' })
    await render(withHistory(), { permissions: COSTING_READ })
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/custos/overhead'))
  })

  it('falha na consulta: mensagem própria e "Tentar de novo"', async () => {
    const gw = withHistory()
    gw.respond('getEffectiveOverheadRate', failResult('unavailable'))
    gw.respond('listOverheadRates', failResult('network'))
    const { user } = await render(gw)
    expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0)
    expect(screen.queryByRole('table')).toBeNull()
    gw.respond('getEffectiveOverheadRate', okResult(effectiveOverheadRate(CURRENT)))
    gw.respond('listOverheadRates', paginate(HISTORY))
    await user.click(screen.getAllByRole('button', { name: 'Tentar de novo' })[0])
    expect(await screen.findByRole('table')).toBeTruthy()
  })

  it('sem costing.read: acesso negado e nenhuma consulta', async () => {
    const gw = withHistory()
    await render(gw, { permissions: ['catalog.products.read'] })
    expect(await screen.findByText('Você não tem permissão para acessar esta área.')).toBeTruthy()
    expect(gw.calls.listOverheadRates).toHaveLength(0)
    expect(gw.calls.getEffectiveOverheadRate).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Incluir taxa' })).toBeNull()
  })
})

async function openAddDialog(user: Awaited<ReturnType<typeof render>>['user']) {
  await screen.findByRole('table')
  await user.click(screen.getByRole('button', { name: 'Incluir taxa' }))
  return screen.getByRole('dialog')
}

async function fill(
  user: Awaited<ReturnType<typeof render>>['user'],
  dialog: HTMLElement,
  value: string,
  date: string,
) {
  const rate = within(dialog).getByLabelText('Valor por hora (R$)')
  const start = within(dialog).getByLabelText('Início da vigência')
  await user.clear(rate)
  if (value) await user.type(rate, value)
  await user.clear(start)
  if (date) await user.type(start, date)
}

describe('OverheadScreen — incluir taxa', () => {
  it('validação local: mensagens de campo e nenhum envio', async () => {
    const gw = withHistory()
    const { user } = await render(gw)
    const dialog = await openAddDialog(user)
    expect(within(dialog).getByLabelText('Início da vigência').getAttribute('type')).toBe('date')
    await user.click(within(dialog).getByRole('button', { name: 'Incluir taxa' }))
    expect(within(dialog).getByText('Informe o valor.')).toBeTruthy()
    expect(within(dialog).getByText('Informe a data.')).toBeTruthy()
    await fill(user, dialog, '1,1234567', '1999-12-31')
    await user.click(within(dialog).getByRole('button', { name: 'Incluir taxa' }))
    expect(within(dialog).getByText('Use até seis casas decimais.')).toBeTruthy()
    expect(within(dialog).getByText('Use uma data entre 01/01/2000 e 31/12/9999.')).toBeTruthy()
    await fill(user, dialog, '1.000.000.000', '2027-02-01')
    await user.click(within(dialog).getByRole('button', { name: 'Incluir taxa' }))
    expect(within(dialog).getByText('O valor máximo é 999.999.999,999999.')).toBeTruthy()
    await fill(user, dialog, 'abc', '2027-02-01')
    await user.click(within(dialog).getByRole('button', { name: 'Incluir taxa' }))
    expect(within(dialog).getByText('Valor inválido.')).toBeTruthy()
    expect(gw.calls.createOverheadRate).toHaveLength(0)
  })

  it('envia um POST com a chave, fecha, avisa e recarrega', async () => {
    const gw = withHistory()
    const { user } = await render(gw, { newIdempotencyKey: () => 'chave-fixa' })
    const dialog = await openAddDialog(user)
    await fill(user, dialog, '12,5', '2027-03-01')
    await user.click(within(dialog).getByRole('button', { name: 'Incluir taxa' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.createOverheadRate).toEqual([
      ['chave-fixa', { hourly_rate: '12.5', effective_from: '2027-03-01' }],
    ])
    expect(screen.getByRole('status').textContent).toBe('Taxa incluída.')
    await waitFor(() => expect(gw.calls.listOverheadRates).toHaveLength(2))
    expect(gw.calls.getEffectiveOverheadRate).toHaveLength(2)
  })

  it('409 recusa: mensagem, campos mantidos e dados mostrados', async () => {
    const gw = withHistory()
    gw.respond('createOverheadRate', failResult('conflict', 'rate_before_today'))
    const { user } = await render(gw)
    const dialog = await openAddDialog(user)
    await fill(user, dialog, '12,5', '2027-03-01')
    await user.click(within(dialog).getByRole('button', { name: 'Incluir taxa' }))
    expect(
      await within(dialog).findByText('A nova taxa não pode começar antes de hoje.'),
    ).toBeTruthy()
    expect((within(dialog).getByLabelText('Valor por hora (R$)') as HTMLInputElement).value).toBe(
      '12,5',
    )
    expect(screen.getByRole('table')).toBeTruthy()
  })

  it('resultado incerto: "Tentar de novo" reenvia com a mesma chave e o mesmo corpo', async () => {
    const gw = withHistory()
    gw.respond('createOverheadRate', failResult('network'))
    let count = 0
    const { user } = await render(gw, { newIdempotencyKey: () => `chave-${(count += 1)}` })
    const dialog = await openAddDialog(user)
    await fill(user, dialog, '12,5', '2027-03-01')
    await user.click(within(dialog).getByRole('button', { name: 'Incluir taxa' }))
    expect(
      await within(dialog).findByText('Não foi possível confirmar se a taxa foi incluída.'),
    ).toBeTruthy()
    gw.respond('createOverheadRate', (_key, request) =>
      okResult(overheadRate({ id: 'nova', hourlyRate: request.hourly_rate })),
    )
    await user.click(within(dialog).getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(gw.calls.createOverheadRate).toHaveLength(2))
    expect(gw.calls.createOverheadRate[1]).toEqual(gw.calls.createOverheadRate[0])
    expect(gw.calls.createOverheadRate[0][0]).toBe('chave-1')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('editar depois de um resultado incerto usa chave nova', async () => {
    const gw = withHistory()
    gw.respond('createOverheadRate', failResult('network'))
    let count = 0
    const { user } = await render(gw, { newIdempotencyKey: () => `chave-${(count += 1)}` })
    const dialog = await openAddDialog(user)
    await fill(user, dialog, '12,5', '2027-03-01')
    await user.click(within(dialog).getByRole('button', { name: 'Incluir taxa' }))
    await within(dialog).findByText('Não foi possível confirmar se a taxa foi incluída.')
    await fill(user, dialog, '13', '2027-03-01')
    await user.click(within(dialog).getByRole('button', { name: 'Incluir taxa' }))
    await waitFor(() => expect(gw.calls.createOverheadRate).toHaveLength(2))
    expect(gw.calls.createOverheadRate[1][0]).toBe('chave-2')
  })

  it('não repete a escrita sozinho após falha', async () => {
    const gw = withHistory()
    gw.respond('createOverheadRate', failResult('unavailable'))
    const { user } = await render(gw)
    const dialog = await openAddDialog(user)
    await fill(user, dialog, '12,5', '2027-03-01')
    await user.click(within(dialog).getByRole('button', { name: 'Incluir taxa' }))
    await within(dialog).findByText('O serviço está indisponível. Tente novamente em instantes.')
    expect(gw.calls.createOverheadRate).toHaveLength(1)
  })
})

describe('OverheadScreen — cancelar taxa', () => {
  async function openCancel(user: Awaited<ReturnType<typeof render>>['user']) {
    await screen.findByRole('table')
    await user.click(screen.getByRole('button', { name: 'Cancelar taxa de 01/01/2027' }))
    return screen.getByRole('dialog')
  }

  it('pede confirmação, cancela uma vez, avisa e recarrega', async () => {
    const gw = withHistory()
    const { user } = await render(gw)
    const dialog = await openCancel(user)
    expect(
      within(dialog).getByText('Cancelar a taxa de R$ 20,000000 que começaria em 01/01/2027?'),
    ).toBeTruthy()
    expect(gw.calls.cancelOverheadRate).toHaveLength(0)
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar taxa' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.cancelOverheadRate).toEqual([['r-future']])
    expect(screen.getByRole('status').textContent).toBe('Taxa cancelada.')
    await waitFor(() => expect(gw.calls.listOverheadRates).toHaveLength(2))
  })

  it('"Voltar" fecha sem cancelar', async () => {
    const gw = withHistory()
    const { user } = await render(gw)
    const dialog = await openCancel(user)
    await user.click(within(dialog).getByRole('button', { name: 'Voltar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(gw.calls.cancelOverheadRate).toHaveLength(0)
  })

  it('rate_already_effective: mensagem no diálogo e histórico recarregado', async () => {
    const gw = withHistory()
    gw.respond('cancelOverheadRate', failResult('conflict', 'rate_already_effective'))
    const { user } = await render(gw)
    const dialog = await openCancel(user)
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar taxa' }))
    expect(
      await within(dialog).findByText('Esta taxa já começou a valer e não pode ser cancelada.'),
    ).toBeTruthy()
    await waitFor(() => expect(gw.calls.listOverheadRates).toHaveLength(2))
    expect(gw.calls.cancelOverheadRate).toHaveLength(1)
  })
})

describe('OverheadScreen — troca de loja', () => {
  it('descarta a resposta atrasada da loja anterior e consulta a nova loja', async () => {
    const list = deferred<Result<OverheadRate[]>>()
    const effective = deferred<Result<EffectiveOverheadRate>>()
    const gw = createFakeOverheadRateGateway({
      listOverheadRates: () => list.promise,
      getEffectiveOverheadRate: () => effective.promise,
    })
    const { user, store } = await renderWithTwoStores(<OverheadScreen />, {
      overheadRateGateway: gw,
      permissions: COSTING_READ,
    })
    await screen.findByText(/Carregando/)
    gw.respond('listOverheadRates', okResult([overheadRate({ hourlyRate: '33.000000' })]))
    gw.respond('getEffectiveOverheadRate', okResult(effectiveOverheadRate(null)))
    await switchToBeta(user)
    await waitFor(() => expect(gw.calls.listOverheadRates.length).toBeGreaterThan(1))
    await act(async () => {
      list.resolve(okResult([overheadRate({ hourlyRate: '99.000000' })]))
      effective.resolve(okResult(effectiveOverheadRate(overheadRate({ hourlyRate: '99.000000' }))))
    })
    expect(await screen.findByText('R$ 33,000000')).toBeTruthy()
    expect(screen.queryByText(/99,000000/)).toBeNull()
    expect(store.getState().overheadRates.history.value?.items[0]?.hourlyRate).toBe('33.000000')
  })

  it('a nova loja sem costing.read vê acesso negado', async () => {
    const gw = withHistory()
    const { user, gateway } = await renderWithTwoStores(<OverheadScreen />, {
      overheadRateGateway: gw,
      permissions: COSTING_READ,
      betaPermissions: ['catalog.products.read'],
    })
    await screen.findByRole('table')
    // A recarga de permissões do acesso negado já devolve a identidade da Loja Beta.
    gateway.respond(
      'getIdentity',
      ok(twoStores('tenant-b', COSTING_READ, ['catalog.products.read'])),
    )
    await switchToBeta(user)
    expect(await screen.findByText('Você não tem permissão para acessar esta área.')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })
})
