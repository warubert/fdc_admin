// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import {
  createFakeValuationGateway,
  failResult,
  MATERIAL_ID,
  NEW_ENTRY_ID,
  okResult,
  revaluationEntry,
} from '../application/testing/fakeValuationGateway'
import type { Result } from '../application/ports'
import type { ValuationEntry } from '../domain/valuation'
import { RevaluationDialog, type RevaluationDialogProps } from './RevaluationDialog'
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

function props(overrides: Partial<RevaluationDialogProps> = {}): RevaluationDialogProps {
  return {
    itemKind: 'material',
    itemId: MATERIAL_ID,
    currentValue: '31.25',
    onClose: vi.fn(),
    onDone: vi.fn(),
    onUncertain: vi.fn(),
    ...overrides,
  }
}

async function open(
  overrides: Partial<RevaluationDialogProps> = {},
  options: Parameters<typeof renderValuation>[1] = {},
) {
  const dialogProps = props(overrides)
  const rendered = await renderValuation(<RevaluationDialog {...dialogProps} />, {
    permissions: WRITE,
    ...options,
  })
  return { ...rendered, dialogProps }
}

const valueField = () => screen.getByRole('textbox', { name: 'Novo valor em estoque (R$)' })
const reasonField = () => screen.getByRole('textbox', { name: 'Motivo' })
const submit = () => screen.getByRole('button', { name: 'Registrar reavaliação' })

async function fill(
  user: Awaited<ReturnType<typeof open>>['user'],
  value = '40',
  reason = 'Inventário',
) {
  await user.type(valueField(), value)
  await user.type(reasonField(), reason)
}

describe('RevaluationDialog', () => {
  it('mostra o valor atual e os campos', async () => {
    await open()
    expect(await screen.findByRole('dialog', { name: 'Reavaliar' })).toBeTruthy()
    expect(screen.getByText(/Valor atual em estoque: R\$ 31,25/)).toBeTruthy()
    expect(valueField()).toBeTruthy()
    expect(reasonField().getAttribute('maxlength')).toBe('500')
    expect(screen.getByText('0/500')).toBeTruthy()
  })

  it('o contador acompanha o motivo', async () => {
    const { user } = await open()
    await user.type(reasonField(), 'abc')
    expect(screen.getByText('3/500')).toBeTruthy()
  })

  it('recusa valor igual ao atual, sem enviar', async () => {
    const gw = createFakeValuationGateway()
    const { user } = await open({}, { valuationGateway: gw })
    await fill(user, '31,25')
    await user.click(submit())
    expect(await screen.findByText('O novo valor é igual ao valor atual.')).toBeTruthy()
    expect(document.activeElement).toBe(valueField())
    expect(gw.calls.revalue).toHaveLength(0)
  })

  it('motivo obrigatório (só espaços não vale) e valor obrigatório', async () => {
    const gw = createFakeValuationGateway()
    const { user } = await open({}, { valuationGateway: gw })
    await user.type(reasonField(), '   ')
    await user.click(submit())
    expect(await screen.findByText('Informe o novo valor.')).toBeTruthy()
    expect(screen.getByText('Informe o motivo.')).toBeTruthy()
    expect(gw.calls.revalue).toHaveLength(0)
  })

  it('motivo com mais de 500 caracteres (colado) é recusado', async () => {
    const gw = createFakeValuationGateway()
    const { user } = await open({}, { valuationGateway: gw })
    await user.type(valueField(), '40')
    const field = reasonField() as HTMLTextAreaElement
    // `maxLength` não limita valor definido por script; a validação do domínio recusa.
    const { fireEvent } = await import('@testing-library/react')
    fireEvent.change(field, { target: { value: 'a'.repeat(501) } })
    await user.click(submit())
    expect(await screen.findByText('Use no máximo 500 caracteres.')).toBeTruthy()
    expect(gw.calls.revalue).toHaveLength(0)
  })

  it('envia um POST com valor normalizado e motivo sem espaços nas pontas', async () => {
    const gw = createFakeValuationGateway()
    const { user, dialogProps } = await open({}, { valuationGateway: gw })
    await fill(user, '40,5', '  Inventário  ')
    await user.click(submit())
    await waitFor(() => expect(dialogProps.onDone).toHaveBeenCalledTimes(1))
    expect(gw.calls.revalue).toEqual([
      ['material', MATERIAL_ID, 'chave-1', { stock_value: '40.5', reason: 'Inventário' }],
    ])
    expect(vi.mocked(dialogProps.onDone).mock.calls[0][0]).toMatchObject({ id: NEW_ENTRY_ID })
  })

  it('duplo clique envia um único POST', async () => {
    const pending = deferred<Result<ValuationEntry>>()
    const gw = createFakeValuationGateway({ revalue: () => pending.promise })
    const { user, dialogProps } = await open({}, { valuationGateway: gw })
    await fill(user)
    await user.dblClick(submit())
    expect(gw.calls.revalue).toHaveLength(1)
    pending.resolve(okResult(revaluationEntry()))
    await waitFor(() => expect(dialogProps.onDone).toHaveBeenCalledTimes(1))
  })

  it.each([
    ['not_valued', 'Este saldo ainda não tem custo. Valorize o saldo antes de reavaliar.'],
    ['idempotency_key_reused', 'Esta tentativa já foi usada. Feche e tente de novo.'],
    ['qualquer', 'Não foi possível registrar: o estado do item mudou. Recarregue e tente de novo.'],
  ])('409 %s mostra a mensagem e mantém os dados', async (code, text) => {
    const gw = createFakeValuationGateway({ revalue: failResult('conflict', code) })
    const { user } = await open({}, { valuationGateway: gw })
    await fill(user)
    await user.click(submit())
    expect((await screen.findByRole('alert')).textContent).toBe(text)
    expect((valueField() as HTMLInputElement).value).toBe('40')
    expect((reasonField() as HTMLTextAreaElement).value).toBe('Inventário')
  })

  it('422 mostra "Confira os dados informados."', async () => {
    const gw = createFakeValuationGateway({ revalue: failResult('validation') })
    const { user } = await open({}, { valuationGateway: gw })
    await fill(user)
    await user.click(submit())
    expect(await screen.findByText('Confira os dados informados.')).toBeTruthy()
  })

  it('resultado incerto: "Tentar de novo" com a mesma chave e o mesmo corpo, mesmo que o valor atual mude', async () => {
    const gw = createFakeValuationGateway({ revalue: failResult('unexpected') })
    const { user, dialogProps } = await open({}, { valuationGateway: gw })
    await fill(user)
    await user.click(submit())
    expect(
      await screen.findByText(/Não foi possível confirmar se a reavaliação foi registrada/),
    ).toBeTruthy()
    expect(dialogProps.onUncertain).toHaveBeenCalledTimes(1)
    gw.respond('revalue', okResult(revaluationEntry()))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(dialogProps.onDone).toHaveBeenCalledTimes(1))
    expect(gw.calls.revalue).toHaveLength(2)
    expect(gw.calls.revalue[1][2]).toBe(gw.calls.revalue[0][2])
    expect(gw.calls.revalue[1][3]).toEqual(gw.calls.revalue[0][3])
  })

  it('mudar motivo ou valor depois da falha gera chave nova', async () => {
    const gw = createFakeValuationGateway({ revalue: failResult('network') })
    const { user } = await open({}, { valuationGateway: gw })
    await fill(user)
    await user.click(submit())
    await screen.findByText(/Não foi possível confirmar/)
    await user.type(reasonField(), ' final')
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(gw.calls.revalue).toHaveLength(2))
    expect(gw.calls.revalue[1][2]).not.toBe(gw.calls.revalue[0][2])
  })

  it('Cancelar fecha sem enviar', async () => {
    const gw = createFakeValuationGateway()
    const { user, dialogProps } = await open({}, { valuationGateway: gw })
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(dialogProps.onClose).toHaveBeenCalledTimes(1)
    expect(gw.calls.revalue).toHaveLength(0)
  })
})
