// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithStore } from '../../test/renderWithStore'
import PasswordResetConfirmPage from './page'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/redefinir-senha',
}))

afterEach(cleanup)

describe('página de nova senha', () => {
  it('mostra o título e o formulário', async () => {
    renderWithStore(<PasswordResetConfirmPage />)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Definir nova senha' }),
    ).toBeTruthy()
    expect(screen.getByLabelText('Token recebido por e-mail')).toBeTruthy()
  })
})
