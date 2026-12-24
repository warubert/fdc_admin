// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithStore } from '../../test/renderWithStore'
import {
  createFakeIdentityGateway,
  deferred,
  fail,
  ok,
} from '../application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import type { IdentityError } from '../domain/types'
import { PasswordResetRequestForm } from './PasswordResetRequestForm'

afterEach(cleanup)

const CONFIRMATION =
  'Se o e-mail estiver cadastrado, você receberá um token para redefinir a senha. O token vale por uma hora.'

async function submit(gateway = createFakeIdentityGateway()) {
  const rendered = renderWithStore(<PasswordResetRequestForm />, { deps: { gateway } })
  await rendered.user.type(screen.getByLabelText('E-mail'), 'pessoa@example.test')
  await rendered.user.click(screen.getByRole('button', { name: 'Enviar token' }))
  return { ...rendered, gateway }
}

describe('PasswordResetRequestForm', () => {
  it('envia o e-mail e mostra a mesma confirmação, exista a conta ou não', async () => {
    const { gateway } = await submit()
    expect(gateway.calls.requestPasswordReset).toEqual(['pessoa@example.test'])
    expect(screen.getByRole('status').textContent).toBe(CONFIRMATION)
    expect(screen.queryByLabelText('E-mail')).toBeNull()
    expect(screen.getByRole('link', { name: 'Já tenho o token' }).getAttribute('href')).toBe(
      '/redefinir-senha',
    )
    expect(screen.getByRole('link', { name: 'Voltar ao login' }).getAttribute('href')).toBe(
      '/login',
    )
  })

  it('envia uma única vez enquanto a solicitação está em andamento', async () => {
    const pending = deferred<Result<void>>()
    const gateway = createFakeIdentityGateway({ requestPasswordReset: () => pending.promise })
    const { user } = await submit(gateway)
    expect(screen.getByRole('button', { name: 'Enviando…' })).toHaveProperty('disabled', true)
    await user.type(screen.getByLabelText('E-mail'), '{Enter}')
    expect(gateway.calls.requestPasswordReset).toHaveLength(1)
    await act(async () => pending.resolve(ok(undefined)))
    expect(screen.getByRole('status').textContent).toBe(CONFIRMATION)
  })

  it('tem link de volta ao login antes do envio', () => {
    renderWithStore(<PasswordResetRequestForm />)
    expect(screen.getByRole('link', { name: 'Voltar ao login' }).getAttribute('href')).toBe(
      '/login',
    )
  })

  const cases: [IdentityError['kind'], string][] = [
    ['validation', 'Informe um e-mail válido.'],
    ['unavailable', 'O envio de e-mail está indisponível no momento. Tente novamente mais tarde.'],
    ['network', 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.'],
    ['unexpected', 'Não foi possível enviar a solicitação. Tente novamente.'],
  ]

  it.each(cases)('%s mostra mensagem própria e mantém o e-mail', async (kind, message) => {
    await submit(
      createFakeIdentityGateway({ requestPasswordReset: fail({ kind } as IdentityError) }),
    )
    expect(screen.getByRole('alert').textContent).toBe(message)
    expect(screen.getByLabelText('E-mail')).toHaveProperty('value', 'pessoa@example.test')
  })
})

describe('PasswordResetRequestForm: limite de tentativas', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  })
  afterEach(() => vi.useRealTimers())

  it('bloqueia o envio pelo Retry-After e reabilita ao fim', async () => {
    const gateway = createFakeIdentityGateway({
      requestPasswordReset: fail({ kind: 'rate_limited', retryAfterSeconds: 2 }),
    })
    const { user } = await submit(gateway)
    expect(screen.getByRole('alert').textContent).toBe('Muitas tentativas. Tente novamente em 2 s.')
    expect(screen.getByRole('button', { name: 'Enviar token' })).toHaveProperty('disabled', true)

    act(() => vi.advanceTimersByTime(2000))
    expect(screen.queryByRole('alert')).toBeNull()
    gateway.respond('requestPasswordReset', ok(undefined))
    await user.click(screen.getByRole('button', { name: 'Enviar token' }))
    expect(gateway.calls.requestPasswordReset).toHaveLength(2)
  })
})
