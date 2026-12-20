// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeMachineGateway,
  failResult,
  machineRate,
  MACHINE_ID,
  okResult,
  paginate,
  TODAY,
} from '../application/testing/fakeResourceGateways'
import type { MachineRate, RateOwner } from '../domain/rate'
import { RateSection } from './RateSection'
import { READ, READ_COSTS, renderResources } from './testing/renderResources'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  usePathname: () => '/recursos/maquinas',
}))

const owner: RateOwner = { kind: 'machine', id: MACHINE_ID }

function Host({ active = true }: { active?: boolean }) {
  const [notice, setNotice] = useState('')
  return (
    <>
      <p role="status">{notice}</p>
      <RateSection owner={owner} ownerActive={active} onNotice={setNotice} />
    </>
  )
}

afterEach(cleanup)

const rate = (id: string, effectiveFrom: string, patch: Partial<MachineRate> = {}) =>
  machineRate({ id, effectiveFrom, ...patch })

const HISTORY = [
  rate('a', '2026-01-01', { hourlyRate: '1' }),
  rate('b', '2026-12-01'),
  rate('c', '2027-01-01'),
]

const render = (
  gateway = createFakeMachineGateway(),
  options: { permissions?: string[]; active?: boolean; newIdempotencyKey?: () => string } = {},
) =>
  renderResources(<Host active={options.active} />, {
    machineGateway: gateway,
    permissions: options.permissions ?? [
      'resources.read',
      'resources.manage',
      'inventory.costs.read',
    ],
    newIdempotencyKey: options.newIdempotencyKey,
  })

const withHistory = (rates: MachineRate[] = HISTORY, effective: MachineRate | null = HISTORY[1]) =>
  createFakeMachineGateway({
    listMachineRates: (_id, page) => paginate(rates)(page),
    getEffectiveMachineRate: (_id, date) => okResult({ date, rate: effective }),
  })

async function openDialog(user = userEvent.setup()) {
  await user.click(await screen.findByRole('button', { name: 'Incluir taxa' }))
  return { user, dialog: await screen.findByRole('dialog') }
}

function fill(
  dialog: HTMLElement,
  values: { dep?: string; energy?: string; maint?: string; date?: string },
) {
  const set = (label: string, value?: string) => {
    if (value !== undefined) {
      fireEvent.change(within(dialog).getByLabelText(label), { target: { value } })
    }
  }
  set('Depreciação (R$ por hora)', values.dep)
  set('Energia (R$ por hora)', values.energy)
  set('Manutenção (R$ por hora)', values.maint)
  set('Início da vigência', values.date)
}

describe('permissão e carregamento', () => {
  it('sem inventory.costs.read não mostra a seção nem consulta taxas', async () => {
    const gw = createFakeMachineGateway()
    await render(gw, { permissions: READ })
    expect(screen.queryByRole('heading', { name: 'Taxa de máquina' })).toBeNull()
    expect(gw.calls.listMachineRates).toHaveLength(0)
    expect(gw.calls.getEffectiveMachineRate).toHaveLength(0)
  })

  it('mostra "Sem taxa vigente" e "Nenhuma taxa registrada."', async () => {
    await render()
    expect(await screen.findByText('Sem taxa vigente')).toBeTruthy()
    expect(screen.getByText('Nenhuma taxa registrada.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Taxa de máquina' })).toBeTruthy()
  })

  it('consulta a taxa vigente na data UTC de hoje', async () => {
    const gw = createFakeMachineGateway()
    await render(gw)
    await screen.findByText('Sem taxa vigente')
    expect(gw.calls.getEffectiveMachineRate[0].slice(0, 2)).toEqual([MACHINE_ID, TODAY])
    expect(gw.calls.listMachineRates[0][1]).toEqual({ limit: 100, offset: 0 })
  })

  it('mostra a taxa vigente com o total do servidor e os três componentes', async () => {
    await render(withHistory())
    expect(await screen.findByText('R$ 2,00 por hora desde 01/12/2026')).toBeTruthy()
    expect(screen.getByText('Depreciação: R$ 1,20')).toBeTruthy()
    expect(screen.getByText('Energia: R$ 0,35')).toBeTruthy()
    expect(screen.getByText('Manutenção: R$ 0,45')).toBeTruthy()
  })

  it('zero é taxa vigente, diferente de "Sem taxa vigente"', async () => {
    const zero = rate('z', '2026-12-01', {
      depreciationPerHour: '0',
      energyPerHour: '0',
      maintenancePerHour: '0',
      hourlyRate: '0',
    })
    await render(withHistory([zero], zero))
    expect(await screen.findByText('R$ 0,00 por hora desde 01/12/2026')).toBeTruthy()
    expect(screen.queryByText('Sem taxa vigente')).toBeNull()
  })
})

describe('histórico', () => {
  it('mostra Depreciação, Energia, Manutenção e Total por hora', async () => {
    await render(withHistory())
    const table = await screen.findByRole('table', { name: 'Histórico de taxas' })
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual([
      'Depreciação',
      'Energia',
      'Manutenção',
      'Total por hora',
      'Início',
      'Fim',
      'Situação',
      'Cancelada em',
      'Ações',
    ])
    const rows = within(table).getAllByRole('row').slice(1)
    const second = rows[1].textContent ?? ''
    expect(second).toContain('R$ 1,20')
    expect(second).toContain('R$ 0,35')
    expect(second).toContain('R$ 0,45')
    expect(second).toContain('R$ 2,00')
    expect(second).toContain('Vigente')
    expect(rows[2].textContent).toContain('Futura')
  })

  it('só a taxa futura tem "Cancelar taxa" e o cancelamento usa o gateway da máquina', async () => {
    const gw = withHistory()
    const user = userEvent.setup()
    await render(gw)
    expect(await screen.findAllByRole('button', { name: /Cancelar taxa/ })).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Cancelar taxa de 01/01/2027' }))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Confirmar cancelamento',
      }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.cancelMachineRate).toEqual([[MACHINE_ID, 'c']])
    expect(screen.getByRole('status').textContent).toBe('Taxa cancelada.')
  })
})

describe('inclusão', () => {
  it('abre com os três componentes, a nota UTC e a data mínima', async () => {
    await render(withHistory([rate('b', '2026-12-01')]))
    const { dialog } = await openDialog()
    expect(within(dialog).getByText('As datas de vigência seguem o calendário UTC.')).toBeTruthy()
    expect(within(dialog).getByText('Data mínima: 19/12/2026')).toBeTruthy()
    expect(within(dialog).getByRole('heading', { name: 'Incluir taxa de máquina' })).toBeTruthy()
  })

  it('mostra a prévia do total só com os três componentes válidos', async () => {
    await render()
    const { dialog } = await openDialog()
    expect(within(dialog).queryByText(/Total previsto/)).toBeNull()
    fill(dialog, { dep: '0,1', energy: '0,2' })
    expect(within(dialog).queryByText(/Total previsto/)).toBeNull()
    fill(dialog, { maint: '1,7' })
    expect(within(dialog).getByText('Total previsto: R$ 2,00 por hora')).toBeTruthy()
    fill(dialog, { energy: 'x' })
    expect(within(dialog).queryByText(/Total previsto/)).toBeNull()
  })

  it('validação mostra o erro de cada componente e não envia', async () => {
    const gw = withHistory()
    await render(gw)
    const { user, dialog } = await openDialog()
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    expect(within(dialog).getAllByText('Informe o valor.')).toHaveLength(3)
    expect(within(dialog).getByText('Informe a data de início.')).toBeTruthy()
    const input = within(dialog).getByLabelText('Energia (R$ por hora)')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.getAttribute('aria-describedby')).toBeTruthy()
    expect(gw.calls.addMachineRate).toHaveLength(0)
  })

  it('envia os três componentes e a data, sem total, com a chave; recarrega e avisa', async () => {
    const gw = withHistory()
    await render(gw, { newIdempotencyKey: () => 'chave-fixa' })
    const { user, dialog } = await openDialog()
    fill(dialog, { dep: '1,2', energy: '0,35', maint: '0,45', date: '2027-03-01' })
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.addMachineRate).toEqual([
      [
        MACHINE_ID,
        'chave-fixa',
        {
          depreciationPerHour: '1.2',
          energyPerHour: '0.35',
          maintenancePerHour: '0.45',
          effectiveFrom: '2027-03-01',
        },
      ],
    ])
    expect(JSON.stringify(gw.calls.addMachineRate[0][2])).not.toContain('hourlyRate')
    expect(screen.getByRole('status').textContent).toBe('Taxa incluída.')
    await waitFor(() => expect(gw.calls.listMachineRates).toHaveLength(2))
  })

  it('o total exibido depois de salvar é o devolvido pelo servidor', async () => {
    const gw = withHistory()
    gw.respond('addMachineRate', (id, _key, request) =>
      okResult(machineRate({ id: 'nova', machineId: id, ...request, hourlyRate: '9.99' })),
    )
    const user = userEvent.setup()
    await render(gw)
    const { dialog } = await openDialog(user)
    fill(dialog, { dep: '1', energy: '1', maint: '1', date: '2027-03-01' })
    gw.respond('listMachineRates', (_id, page) =>
      paginate([
        ...HISTORY,
        machineRate({ id: 'nova', effectiveFrom: '2027-03-01', hourlyRate: '9.99' }),
      ])(page),
    )
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    expect(await screen.findByText('R$ 9,99')).toBeTruthy()
  })

  it('zero é aceito nos componentes', async () => {
    const gw = withHistory()
    await render(gw)
    const { user, dialog } = await openDialog()
    fill(dialog, { dep: '0', energy: '0', maint: '0', date: '2027-03-01' })
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    await waitFor(() => expect(gw.calls.addMachineRate).toHaveLength(1))
  })

  it.each([
    ['rate_not_after_latest', 'A nova taxa precisa começar depois do início da última taxa.'],
    ['rate_before_today', 'A nova taxa não pode começar antes de hoje.'],
    ['inactive_resource', 'Recursos inativos não recebem taxas novas.'],
    [
      'idempotency_key_reused',
      'Este envio conflita com um anterior. Confira o histórico e envie de novo.',
    ],
  ] as const)(
    'recusa %s: mensagem, dados mantidos e histórico recarregado',
    async (reason, text) => {
      const gw = withHistory()
      gw.respond('addMachineRate', failResult('conflict', reason))
      await render(gw)
      const { user, dialog } = await openDialog()
      fill(dialog, { dep: '1', energy: '2', maint: '3', date: '2027-03-01' })
      const before = gw.calls.listMachineRates.length
      await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
      expect(await within(dialog).findByText(text)).toBeTruthy()
      expect(
        (within(dialog).getByLabelText('Energia (R$ por hora)') as HTMLInputElement).value,
      ).toBe('2')
      await waitFor(() => expect(gw.calls.listMachineRates.length).toBe(before + 1))
    },
  )

  it('resultado incerto: "Tentar de novo" reenvia chave e corpo idênticos', async () => {
    const gw = withHistory()
    gw.respond('addMachineRate', failResult('network'))
    let count = 0
    await render(gw, { newIdempotencyKey: () => `chave-${(count += 1)}` })
    const { user, dialog } = await openDialog()
    fill(dialog, { dep: '1', energy: '2', maint: '3', date: '2027-03-01' })
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    await within(dialog).findByText(/Não foi possível confirmar/)
    await user.click(within(dialog).getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(gw.calls.addMachineRate).toHaveLength(2))
    expect(gw.calls.addMachineRate[1]).toEqual(gw.calls.addMachineRate[0])
    expect(count).toBe(1)
  })

  it('alterar qualquer componente depois de um resultado incerto usa chave nova', async () => {
    const gw = withHistory()
    gw.respond('addMachineRate', failResult('unexpected'))
    let count = 0
    await render(gw, { newIdempotencyKey: () => `chave-${(count += 1)}` })
    const { user, dialog } = await openDialog()
    fill(dialog, { dep: '1', energy: '2', maint: '3', date: '2027-03-01' })
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    await within(dialog).findByText(/Não foi possível confirmar/)
    fill(dialog, { maint: '4' })
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    await waitFor(() => expect(gw.calls.addMachineRate).toHaveLength(2))
    expect(gw.calls.addMachineRate[0][1]).toBe('chave-1')
    expect(gw.calls.addMachineRate[1][1]).toBe('chave-2')
  })

  it('sem resources.manage não oferece incluir nem cancelar', async () => {
    await render(withHistory(), { permissions: READ_COSTS })
    await screen.findByRole('table', { name: 'Histórico de taxas' })
    expect(screen.queryByRole('button', { name: /Cancelar taxa/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Incluir taxa' })).toBeNull()
  })
})

describe('máquina inativa', () => {
  it('não oferece "Incluir taxa" e explica', async () => {
    await render(withHistory(), { active: false })
    await screen.findByRole('table', { name: 'Histórico de taxas' })
    expect(screen.queryByRole('button', { name: 'Incluir taxa' })).toBeNull()
    expect(screen.getByText('Máquinas inativas não recebem taxas novas.')).toBeTruthy()
  })
})
