// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { renderWithStore } from '../../test/renderWithStore'
import PasswordResetRequestPage from './page'

afterEach(cleanup)

describe('página de recuperação de senha', () => {
  it('mostra o título e o formulário', () => {
    renderWithStore(<PasswordResetRequestPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Recuperar senha' })).toBeTruthy()
    expect(screen.getByLabelText('E-mail')).toBeTruthy()
  })
})
