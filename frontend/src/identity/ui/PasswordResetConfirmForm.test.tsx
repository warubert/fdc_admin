// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithStore } from '../../test/renderWithStore'
import { createFakeIdentityGateway, fail } from '../application/testing/fakeIdentityGateway'
import type { IdentityError } from '../domain/types'
import { PasswordResetConfirmForm } from './PasswordResetConfirmForm'

const navigation = vi.hoisted(() => ({
  router: { replace: vi.fn(), push: vi.fn() },
  params: new URLSearchParams(),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  usePathname: () => '/redefinir-senha',
}))

beforeEach(() => {
  navigation.router.replace.mockReset()
  navigation.params = new URLSearchParams()
})
afterEach(cleanup)

const TOKEN = 'ab'.repeat(32)
const PASSWORD = 'nova-senha-forte'

async function fill(
  gateway = createFakeIdentityGateway(),
  { token = TOKEN, password = PASSWORD, confirmation = PASSWORD } = {},
) {
  const rendered = renderWithStore(<PasswordResetConfirmForm />, { deps: { gateway } })
  if (token) await rendered.user.type(screen.getByLabelText('Token recebido por e-mail'), token)
  await rendered.user.type(screen.getByLabelText('Nova senha'), password)
  await rendered.user.type(screen.getByLabelText('Confirme a nova senha'), confirmation)
  await rendered.user.click(screen.getByRole('button', { name: 'Redefinir senha' }))
  return { ...rendered, gateway }
}

describe('PasswordResetConfirmForm', () => {
  it('redefine a senha e volta ao login com aviso', async () => {
    const { gateway } = await fill()
    expect(gateway.calls.confirmPasswordReset).toEqual([{ token: TOKEN, newPassword: PASSWORD }])
    expect(navigation.router.replace).toHaveBeenCalledWith('/login?aviso=senha-redefinida')
  })

  it('preenche o token pela URL e o retira do endereço', async () => {
    navigation.params = new URLSearchParams({ token: TOKEN })
    const gateway = createFakeIdentityGateway()
    const { user } = renderWithStore(<PasswordResetConfirmForm />, { deps: { gateway } })
    expect(screen.getByLabelText('Token recebido por e-mail')).toHaveProperty('value', TOKEN)
    expect(navigation.router.replace).toHaveBeenCalledWith('/redefinir-senha')

    await user.type(screen.getByLabelText('Nova senha'), PASSWORD)
    await user.type(screen.getByLabelText('Confirme a nova senha'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Redefinir senha' }))
    expect(gateway.calls.confirmPasswordReset).toEqual([{ token: TOKEN, newPassword: PASSWORD }])
  })

  it('descarta espaços e quebras de linha do token colado', async () => {
    const { user } = renderWithStore(<PasswordResetConfirmForm />)
    await user.click(screen.getByLabelText('Token recebido por e-mail'))
    await user.paste(` ${TOKEN.slice(0, 20)}\n${TOKEN.slice(20)} `)
    expect(screen.getByLabelText('Token recebido por e-mail')).toHaveProperty('value', TOKEN)
  })

  it('valida no cliente sem chamar a API', async () => {
    const { gateway } = await fill(createFakeIdentityGateway(), {
      token: 'curto',
      password: 'curta',
      confirmation: 'outra',
    })
    expect(gateway.calls.confirmPasswordReset).toHaveLength(0)
    expect(screen.getByText('Cole o token de 64 caracteres recebido por e-mail.')).toBeTruthy()
    expect(screen.getByText('A nova senha precisa ter pelo menos 12 caracteres.')).toBeTruthy()
    expect(screen.getByText('As senhas não coincidem.')).toBeTruthy()
    expect(screen.getByLabelText('Nova senha').getAttribute('aria-invalid')).toBe('true')
  })

  it('token inválido ou expirado oferece nova solicitação e limpa as senhas', async () => {
    await fill(createFakeIdentityGateway({ confirmPasswordReset: fail({ kind: 'unauthorized' }) }))
    expect(screen.getByRole('alert').textContent).toContain(
      'Token inválido ou expirado. Solicite um novo token.',
    )
    expect(screen.getByRole('link', { name: 'Solicitar novo token' }).getAttribute('href')).toBe(
      '/recuperar-senha',
    )
    expect(screen.getByLabelText('Nova senha')).toHaveProperty('value', '')
    expect(screen.getByLabelText('Confirme a nova senha')).toHaveProperty('value', '')
    expect(screen.getByLabelText('Token recebido por e-mail')).toHaveProperty('value', TOKEN)
    expect(navigation.router.replace).not.toHaveBeenCalled()
  })

  const cases: [IdentityError['kind'], string][] = [
    ['validation', 'Verifique o token e a nova senha informados.'],
    ['unavailable', 'Serviço temporariamente indisponível. Tente novamente em instantes.'],
    ['network', 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.'],
    ['unexpected', 'Não foi possível redefinir a senha. Tente novamente.'],
  ]

  it.each(cases)('%s mostra mensagem própria', async (kind, message) => {
    await fill(createFakeIdentityGateway({ confirmPasswordReset: fail({ kind } as IdentityError) }))
    expect(screen.getByRole('alert').textContent).toBe(message)
  })
})

describe('PasswordResetConfirmForm: limite de tentativas', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  })
  afterEach(() => vi.useRealTimers())

  it('bloqueia o envio pelo Retry-After', async () => {
    await fill(
      createFakeIdentityGateway({
        confirmPasswordReset: fail({ kind: 'rate_limited', retryAfterSeconds: 3 }),
      }),
    )
    expect(screen.getByRole('alert').textContent).toBe('Muitas tentativas. Tente novamente em 3 s.')
    expect(screen.getByRole('button', { name: 'Redefinir senha' })).toHaveProperty('disabled', true)
    act(() => vi.advanceTimersByTime(3000))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('button', { name: 'Redefinir senha' })).toHaveProperty(
      'disabled',
      false,
    )
  })
})
