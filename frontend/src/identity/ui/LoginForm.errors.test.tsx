// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithStore } from '../../test/renderWithStore'
import { createFakeIdentityGateway, fail } from '../application/testing/fakeIdentityGateway'
import type { IdentityError } from '../domain/types'
import { LoginForm } from './LoginForm'

afterEach(cleanup)

async function submit(error: IdentityError) {
  const gateway = createFakeIdentityGateway({ login: fail(error) })
  const rendered = renderWithStore(<LoginForm />, { deps: { gateway } })
  await rendered.user.type(screen.getByLabelText('E-mail'), 'pessoa@example.test')
  await rendered.user.type(screen.getByLabelText('Senha'), 'senha')
  await rendered.user.click(screen.getByRole('button', { name: 'Entrar' }))
  return { ...rendered, gateway }
}

describe('LoginForm: limite de tentativas', () => {
  beforeEach(() => {
    // Só o intervalo e o relógio: o Testing Library depende de setTimeout real.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  })
  afterEach(() => vi.useRealTimers())

  it('bloqueia o envio com contagem regressiva e reabilita ao fim', async () => {
    const { user, gateway } = await submit({ kind: 'rate_limited', retryAfterSeconds: 3 })

    expect(screen.getByRole('alert').textContent).toBe('Muitas tentativas. Tente novamente em 3 s.')
    const button = screen.getByRole('button', { name: /Entrar|Aguarde/ })
    expect(button).toHaveProperty('disabled', true)
    expect(screen.getByLabelText('E-mail')).toHaveProperty('value', 'pessoa@example.test')

    act(() => vi.advanceTimersByTime(1000))
    expect(screen.getByRole('alert').textContent).toBe('Muitas tentativas. Tente novamente em 2 s.')

    act(() => vi.advanceTimersByTime(1000))
    expect(screen.getByRole('alert').textContent).toBe('Muitas tentativas. Tente novamente em 1 s.')

    act(() => vi.advanceTimersByTime(1000))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('button', { name: 'Entrar' })).toHaveProperty('disabled', false)

    await user.type(screen.getByLabelText('Senha'), 'senha')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(gateway.calls.login).toHaveLength(2)
  })
})

describe('LoginForm: mensagens por tipo de falha', () => {
  const cases: [IdentityError['kind'], string][] = [
    ['validation', 'Verifique o e-mail e a senha informados.'],
    ['unavailable', 'Serviço temporariamente indisponível. Tente novamente em instantes.'],
    ['network', 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.'],
    ['unexpected', 'Não foi possível entrar. Tente novamente.'],
  ]

  it.each(cases)('%s mostra mensagem própria e preserva o e-mail', async (kind, message) => {
    await submit({ kind } as IdentityError)
    expect((await screen.findByRole('alert')).textContent).toBe(message)
    expect(screen.getByLabelText('E-mail')).toHaveProperty('value', 'pessoa@example.test')
    expect(screen.getByLabelText('Senha')).toHaveProperty('value', '')
  })

  it('as mensagens são distintas entre si', () => {
    expect(new Set(cases.map(([, message]) => message)).size).toBe(cases.length)
  })
})
