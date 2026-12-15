// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { renderWithStore } from '../../test/renderWithStore'
import {
  createFakeIdentityGateway,
  deferred,
  fail,
  FAKE_TOKEN,
  FAR_FUTURE,
  ok,
} from '../application/testing/fakeIdentityGateway'
import type { LoginSuccess, Result } from '../application/ports'
import { LoginForm } from './LoginForm'

afterEach(cleanup)

describe('LoginForm', () => {
  it('associa os rótulos aos campos', () => {
    renderWithStore(<LoginForm />)
    expect(screen.getByLabelText('E-mail')).toHaveProperty('type', 'email')
    expect(screen.getByLabelText('Senha')).toHaveProperty('type', 'password')
  })

  it('envia uma única vez enquanto autentica', async () => {
    const pending = deferred<Result<LoginSuccess>>()
    const gateway = createFakeIdentityGateway({ login: () => pending.promise })
    const { user } = renderWithStore(<LoginForm />, { deps: { gateway } })

    await user.type(screen.getByLabelText('E-mail'), 'pessoa@example.test')
    await user.type(screen.getByLabelText('Senha'), 'senha')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    await user.click(screen.getByRole('button', { name: /Entrando/ }))
    await user.type(screen.getByLabelText('E-mail'), '{Enter}')

    expect(gateway.calls.login).toHaveLength(1)
    pending.resolve(ok({ accessToken: FAKE_TOKEN, expiresAt: FAR_FUTURE }))
  })

  it('mostra mensagem genérica, limpa a senha e mantém o e-mail após falha', async () => {
    const gateway = createFakeIdentityGateway({ login: fail({ kind: 'invalid_credentials' }) })
    const { user } = renderWithStore(<LoginForm />, { deps: { gateway } })

    await user.type(screen.getByLabelText('E-mail'), 'pessoa@example.test')
    await user.type(screen.getByLabelText('Senha'), 'senha-errada')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe('E-mail ou senha incorretos.')
    expect(screen.getByLabelText('Senha')).toHaveProperty('value', '')
    expect(screen.getByLabelText('E-mail')).toHaveProperty('value', 'pessoa@example.test')
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Entrar' })).toHaveProperty('disabled', false),
    )
  })
})
