// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeWorkCenterGateway,
  failResult,
  laborRate,
  okResult,
  paginate,
  TODAY,
  WORK_CENTER_ID,
} from '../application/testing/fakeResourceGateways'
import type { LaborRate, RateOwner } from '../domain/rate'
import { RateSection } from './RateSection'
import { READ, READ_COSTS, renderResources } from './testing/renderResources'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  usePathname: () => '/recursos/centros',
}))

const owner: RateOwner = { kind: 'work_center', id: WORK_CENTER_ID }

/** A página hospeda a região de status; a seção só informa os avisos de sucesso. */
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

const rate = (id: string, effectiveFrom: string, patch: Partial<LaborRate> = {}) =>
  laborRate({ id, effectiveFrom, hourlyRate: '25.50', ...patch })

const HISTORY = [
  rate('a', '2026-01-01', { hourlyRate: '20' }),
  rate('b', '2026-12-01'),
  rate('c', '2027-01-01', { hourlyRate: '27' }),
  rate('x', '2027-02-01', {
    status: 'cancelled',
    cancelledAt: '2026-12-10T10:00:00Z',
  }),
]

const render = (
  gateway = createFakeWorkCenterGateway(),
  options: { permissions?: string[]; active?: boolean; newIdempotencyKey?: () => string } = {},
) =>
  renderResources(<Host active={options.active} />, {
    workCenterGateway: gateway,
    permissions: options.permissions ?? [
      'resources.read',
      'resources.manage',
      'inventory.costs.read',
    ],
    newIdempotencyKey: options.newIdempotencyKey,
  })

const withHistory = (rates: LaborRate[] = HISTORY, effective: LaborRate | null = HISTORY[1]) =>
  createFakeWorkCenterGateway({
    listLaborRates: (_id, page) => paginate(rates)(page),
    getEffectiveLaborRate: (_id, date) => okResult({ date, rate: effective }),
  })

async function openDialog(user = userEvent.setup()) {
  await user.click(await screen.findByRole('button', { name: 'Incluir taxa' }))
  return { user, dialog: await screen.findByRole('dialog') }
}

function fill(dialog: HTMLElement, value: string, date: string) {
  fireEvent.change(within(dialog).getByLabelText('Valor por hora (R$)'), {
    target: { value },
  })
  fireEvent.change(within(dialog).getByLabelText('Início da vigência'), { target: { value: date } })
}

describe('permissão e carregamento', () => {
  it('sem inventory.costs.read não mostra a seção nem consulta taxas', async () => {
    const gw = createFakeWorkCenterGateway()
    await render(gw, { permissions: READ })
    expect(screen.queryByRole('heading', { name: 'Taxa de mão de obra' })).toBeNull()
    expect(gw.calls.listLaborRates).toHaveLength(0)
    expect(gw.calls.getEffectiveLaborRate).toHaveLength(0)
  })

  it('mostra carregamento e depois "Sem taxa vigente" e "Nenhuma taxa registrada."', async () => {
    await render()
    expect(screen.getByText('Carregando taxas…')).toBeTruthy()
    expect(await screen.findByText('Sem taxa vigente')).toBeTruthy()
    expect(screen.getByText('Nenhuma taxa registrada.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Taxa de mão de obra' })).toBeTruthy()
  })

  it('consulta a taxa vigente na data UTC de hoje e o histórico de 100 em 100', async () => {
    const gw = createFakeWorkCenterGateway()
    await render(gw)
    await screen.findByText('Sem taxa vigente')
    expect(gw.calls.getEffectiveLaborRate[0].slice(0, 2)).toEqual([WORK_CENTER_ID, TODAY])
    expect(gw.calls.listLaborRates[0][1]).toEqual({ limit: 100, offset: 0 })
  })

  it('mostra a taxa vigente', async () => {
    await render(withHistory())
    expect(await screen.findByText('R$ 25,50 por hora desde 01/12/2026')).toBeTruthy()
  })

  it('falha ao carregar oferece "Tentar novamente"', async () => {
    const gw = createFakeWorkCenterGateway({
      listLaborRates: failResult('unavailable'),
      getEffectiveLaborRate: failResult('unavailable'),
    })
    const user = userEvent.setup()
    await render(gw)
    const alerts = await screen.findAllByRole('alert')
    expect(alerts.length).toBeGreaterThan(0)
    gw.respond('listLaborRates', okResult([]))
    gw.respond('getEffectiveLaborRate', (_id, date) => okResult({ date, rate: null }))
    await user.click(screen.getAllByRole('button', { name: 'Tentar novamente' })[0])
    expect(await screen.findByText('Sem taxa vigente')).toBeTruthy()
  })
})

describe('histórico', () => {
  it('mostra valor, início, fim, situação e cancelamento', async () => {
    await render(withHistory())
    const table = await screen.findByRole('table', { name: 'Histórico de taxas' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(4)
    const texts = rows.map((row) => row.textContent ?? '')
    expect(texts[0]).toContain('R$ 20,00')
    expect(texts[0]).toContain('01/01/2026')
    expect(texts[0]).toContain('até 30/11/2026')
    expect(texts[0]).toContain('Encerrada')
    expect(texts[1]).toContain('até 31/12/2026')
    expect(texts[1]).toContain('Vigente')
    expect(texts[2]).toContain('sem fim')
    expect(texts[2]).toContain('Futura')
    expect(texts[3]).toContain('Cancelada')
    expect(texts[3]).toContain('sem fim')
    expect(within(rows[3]).getByText(/10\/12\/2026/)).toBeTruthy()
  })

  it('pagina localmente de 25 em 25', async () => {
    const many = Array.from({ length: 30 }, (_, index) =>
      rate(`r${index}`, new Date(Date.UTC(2020, 0, 1 + index)).toISOString().slice(0, 10)),
    )
    const user = userEvent.setup()
    await render(withHistory(many, null))
    const table = await screen.findByRole('table', { name: 'Histórico de taxas' })
    expect(within(table).getAllByRole('row')).toHaveLength(26)
    expect(screen.getByText('Página 1 de 2')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Próxima página' }))
    expect(within(table).getAllByRole('row')).toHaveLength(6)
    expect(screen.getByText('Página 2 de 2')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Página anterior' }))
    expect(screen.getByText('Página 1 de 2')).toBeTruthy()
  })

  it('avisa quando o histórico foi truncado em 1.000 taxas', async () => {
    const gw = createFakeWorkCenterGateway({
      listLaborRates: (_id, page) =>
        paginate(
          Array.from({ length: 2000 }, (_, index) =>
            rate(
              `r${index}`,
              `${2000 + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}-01`,
            ),
          ),
        )(page),
    })
    await render(gw)
    expect(await screen.findByText(/primeiras 1\.000 taxas/)).toBeTruthy()
    expect(gw.calls.listLaborRates).toHaveLength(10)
  })
})

describe('cancelamento', () => {
  it('só taxas futuras têm "Cancelar taxa"', async () => {
    await render(withHistory())
    await screen.findByRole('table', { name: 'Histórico de taxas' })
    expect(screen.getAllByRole('button', { name: /Cancelar taxa/ })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Cancelar taxa de 01/01/2027' })).toBeTruthy()
  })

  it('sem resources.manage não oferece incluir nem cancelar', async () => {
    await render(withHistory(), { permissions: READ_COSTS })
    await screen.findByRole('table', { name: 'Histórico de taxas' })
    expect(screen.queryByRole('button', { name: /Cancelar taxa/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Incluir taxa' })).toBeNull()
  })

  it('confirma, cancela uma vez, recarrega e avisa', async () => {
    const gw = withHistory()
    const user = userEvent.setup()
    await render(gw)
    await user.click(await screen.findByRole('button', { name: 'Cancelar taxa de 01/01/2027' }))
    const dialog = await screen.findByRole('dialog')
    expect(
      within(dialog).getByText(/A taxa de 01\/01\/2027 continuará no histórico como cancelada\./),
    ).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar cancelamento' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.cancelLaborRate).toEqual([[WORK_CENTER_ID, 'c']])
    expect(screen.getByRole('status').textContent).toBe('Taxa cancelada.')
    expect(gw.calls.listLaborRates.length).toBeGreaterThanOrEqual(2)
    expect(gw.calls.getEffectiveLaborRate.length).toBeGreaterThanOrEqual(2)
  })

  it('recusa por rate_already_effective mostra a mensagem e recarrega o histórico', async () => {
    const gw = withHistory()
    gw.respond('cancelLaborRate', failResult('conflict', 'rate_already_effective'))
    const user = userEvent.setup()
    await render(gw)
    await user.click(await screen.findByRole('button', { name: 'Cancelar taxa de 01/01/2027' }))
    const dialog = await screen.findByRole('dialog')
    const before = gw.calls.listLaborRates.length
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar cancelamento' }))
    expect(
      await within(dialog).findByText('Essa taxa já começou a valer e não pode ser cancelada.'),
    ).toBeTruthy()
    await waitFor(() => expect(gw.calls.listLaborRates.length).toBe(before + 1))
  })
})

describe('inclusão', () => {
  it('abre com a nota UTC e a data mínima', async () => {
    await render(withHistory([rate('b', '2026-12-01')]))
    const { dialog } = await openDialog()
    expect(within(dialog).getByText('As datas de vigência seguem o calendário UTC.')).toBeTruthy()
    expect(within(dialog).getByText('Data mínima: 19/12/2026')).toBeTruthy()
  })

  it('sem taxas a data mínima é 01/01/2000', async () => {
    await render()
    const { dialog } = await openDialog()
    expect(within(dialog).getByText('Data mínima: 01/01/2000')).toBeTruthy()
  })

  it('validação bloqueia o envio e mostra os erros por campo', async () => {
    const gw = withHistory()
    await render(gw)
    const { user, dialog } = await openDialog()
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    expect(within(dialog).getByText('Informe o valor.')).toBeTruthy()
    expect(within(dialog).getByText('Informe a data de início.')).toBeTruthy()
    const input = within(dialog).getByLabelText('Valor por hora (R$)')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.getAttribute('aria-describedby')).toBeTruthy()
    expect(gw.calls.addLaborRate).toHaveLength(0)
  })

  it('envia valor e data normalizados com a chave da intenção; recarrega e avisa', async () => {
    const gw = withHistory()
    await render(gw, { newIdempotencyKey: () => 'chave-fixa' })
    const { user, dialog } = await openDialog()
    fill(dialog, '27,5', '2027-03-01')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.addLaborRate).toEqual([
      [WORK_CENTER_ID, 'chave-fixa', { hourlyRate: '27.5', effectiveFrom: '2027-03-01' }],
    ])
    expect(screen.getByRole('status').textContent).toBe('Taxa incluída.')
    // Uma consulta ao abrir e uma depois do sucesso: o aviso não dispara outra.
    await waitFor(() => expect(gw.calls.listLaborRates).toHaveLength(2))
    expect(gw.calls.getEffectiveLaborRate).toHaveLength(2)
  })

  it('zero é aceito', async () => {
    const gw = withHistory()
    await render(gw)
    const { user, dialog } = await openDialog()
    fill(dialog, '0', '2027-03-01')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    await waitFor(() => expect(gw.calls.addLaborRate).toHaveLength(1))
    expect(gw.calls.addLaborRate[0][2]).toEqual({ hourlyRate: '0', effectiveFrom: '2027-03-01' })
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
      gw.respond('addLaborRate', failResult('conflict', reason))
      await render(gw)
      const { user, dialog } = await openDialog()
      fill(dialog, '27,5', '2027-03-01')
      const before = gw.calls.listLaborRates.length
      await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
      expect(await within(dialog).findByText(text)).toBeTruthy()
      expect((within(dialog).getByLabelText('Valor por hora (R$)') as HTMLInputElement).value).toBe(
        '27,5',
      )
      expect((within(dialog).getByLabelText('Início da vigência') as HTMLInputElement).value).toBe(
        '2027-03-01',
      )
      await waitFor(() => expect(gw.calls.listLaborRates.length).toBe(before + 1))
    },
  )

  it('resultado incerto: "Tentar de novo" reenvia com a mesma chave e o mesmo corpo', async () => {
    const gw = withHistory()
    gw.respond('addLaborRate', failResult('network'))
    let count = 0
    await render(gw, { newIdempotencyKey: () => `chave-${(count += 1)}` })
    const { user, dialog } = await openDialog()
    fill(dialog, '27,5', '2027-03-01')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    expect(
      await within(dialog).findByText(
        'Não foi possível confirmar se a alteração foi salva. Recarregue para conferir antes de tentar de novo.',
      ),
    ).toBeTruthy()
    gw.respond('addLaborRate', (id, key, request) =>
      okResult(laborRate({ id: 'nova', workCenterId: id, ...request })),
    )
    await user.click(within(dialog).getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(gw.calls.addLaborRate).toHaveLength(2))
    expect(gw.calls.addLaborRate[1]).toEqual(gw.calls.addLaborRate[0])
    expect(gw.calls.addLaborRate[0][1]).toBe('chave-1')
    expect(count).toBe(1)
  })

  it('editar depois de um resultado incerto usa uma chave nova', async () => {
    const gw = withHistory()
    gw.respond('addLaborRate', failResult('unexpected'))
    let count = 0
    await render(gw, { newIdempotencyKey: () => `chave-${(count += 1)}` })
    const { user, dialog } = await openDialog()
    fill(dialog, '27,5', '2027-03-01')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    await within(dialog).findByText(/Não foi possível confirmar/)
    fill(dialog, '28', '2027-03-01')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    await waitFor(() => expect(gw.calls.addLaborRate).toHaveLength(2))
    expect(gw.calls.addLaborRate[0][1]).toBe('chave-1')
    expect(gw.calls.addLaborRate[1][1]).toBe('chave-2')
  })

  it('idempotency_key_reused: a próxima tentativa, mesmo sem editar, usa chave nova', async () => {
    const gw = withHistory()
    gw.respond('addLaborRate', failResult('conflict', 'idempotency_key_reused'))
    let count = 0
    await render(gw, { newIdempotencyKey: () => `chave-${(count += 1)}` })
    const { user, dialog } = await openDialog()
    fill(dialog, '27,5', '2027-03-01')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    await within(dialog).findByText(/Este envio conflita com um anterior/)
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    await waitFor(() => expect(gw.calls.addLaborRate).toHaveLength(2))
    expect(gw.calls.addLaborRate[1][1]).toBe('chave-2')
  })

  it('"25,5" e "25,50" são pedidos diferentes e usam chaves diferentes', async () => {
    const gw = withHistory()
    gw.respond('addLaborRate', failResult('network'))
    let count = 0
    await render(gw, { newIdempotencyKey: () => `chave-${(count += 1)}` })
    const { user, dialog } = await openDialog()
    fill(dialog, '25,5', '2027-03-01')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    await within(dialog).findByText(/Não foi possível confirmar/)
    fill(dialog, '25,50', '2027-03-01')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    await waitFor(() => expect(gw.calls.addLaborRate).toHaveLength(2))
    expect(gw.calls.addLaborRate[1][1]).toBe('chave-2')
  })

  it('o formulário ocupado fica aria-busy e não envia duas vezes', async () => {
    const gw = withHistory()
    let release: (value: unknown) => void = () => {}
    gw.respond('addLaborRate', (() => new Promise((resolve) => (release = resolve))) as never)
    await render(gw)
    const { user, dialog } = await openDialog()
    fill(dialog, '27', '2027-03-01')
    const submit = within(dialog).getByRole('button', { name: 'Salvar taxa' })
    await user.click(submit)
    await waitFor(() => expect(submit.hasAttribute('disabled')).toBe(true))
    expect(dialog.querySelector('form')?.getAttribute('aria-busy')).toBe('true')
    release(okResult(laborRate({ id: 'nova' })))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.addLaborRate).toHaveLength(1)
  })

  it('Cancelar fecha o diálogo sem enviar', async () => {
    const gw = withHistory()
    await render(gw)
    const { user, dialog } = await openDialog()
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.addLaborRate).toHaveLength(0)
  })
})

describe('centro inativo', () => {
  it('não oferece "Incluir taxa" e explica', async () => {
    await render(withHistory(), { active: false })
    await screen.findByRole('table', { name: 'Histórico de taxas' })
    expect(screen.queryByRole('button', { name: 'Incluir taxa' })).toBeNull()
    expect(screen.getByText('Centros inativos não recebem taxas novas.')).toBeTruthy()
  })
})
