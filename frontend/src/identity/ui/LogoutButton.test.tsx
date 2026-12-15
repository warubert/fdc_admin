// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { renderWithStore } from '../../test/renderWithStore'
import { createFakeIdentityGateway } from '../application/testing/fakeIdentityGateway'
import { login } from '../application/thunks'
import { LogoutButton } from './LogoutButton'
import { UnsavedChangesProvider } from './UnsavedChanges'
import { useUnsavedChanges } from './unsavedChangesContext'

afterEach(cleanup)

function DirtyForm() {
  const [dirty] = useState(true)
  useUnsavedChanges(dirty)
  return null
}

async function setup(dirty: boolean) {
  const gateway = createFakeIdentityGateway()
  const rendered = renderWithStore(
    <UnsavedChangesProvider>
      {dirty && <DirtyForm />}
      <LogoutButton />
    </UnsavedChangesProvider>,
    { deps: { gateway } },
  )
  await act(() => rendered.store.dispatch(login({ email: 'a@b.c', password: 'x' })))
  return { ...rendered, gateway }
}

describe('LogoutButton', () => {
  it('sai diretamente sem alterações não salvas', async () => {
    const { user, store, gateway } = await setup(false)
    await user.click(screen.getByRole('button', { name: 'Sair' }))
    expect(gateway.calls.logout).toBe(1)
    expect(store.getState().session).toMatchObject({ status: 'anonymous', endReason: 'logout' })
  })

  it('confirma o descarte antes de sair; cancelar mantém a sessão', async () => {
    const { user, store, gateway } = await setup(true)

    await user.click(screen.getByRole('button', { name: 'Sair' }))
    await user.click(screen.getByRole('button', { name: 'Continuar editando' }))
    expect(gateway.calls.logout).toBe(0)
    expect(store.getState().session.status).toBe('authenticated')

    await user.click(screen.getByRole('button', { name: 'Sair' }))
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))
    expect(gateway.calls.logout).toBe(1)
    expect(store.getState().session.status).toBe('anonymous')
  })
})
