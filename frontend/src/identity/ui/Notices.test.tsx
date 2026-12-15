// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithStore } from '../../test/renderWithStore'
import { flushPromises } from '../application/testing/recordingStore'
import {
  buildIdentity,
  createFakeIdentityGateway,
  ok,
} from '../application/testing/fakeIdentityGateway'
import { login } from '../application/thunks'
import { AccessDenied, NotFoundNotice } from './Notices'
import { SessionGate } from './SessionGate'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/',
}))

afterEach(cleanup)

describe('NotFoundNotice', () => {
  it('não revela a existência do recurso em outra loja', () => {
    render(<NotFoundNotice />)
    expect(screen.getByRole('heading').textContent).toBe('Não encontramos o que você procura.')
    expect(document.body.textContent).not.toMatch(/outra loja/i)
  })
})

describe('AccessDenied', () => {
  it('recarrega a identidade uma única vez, sem ciclo', async () => {
    const identity = buildIdentity({ activeTenantId: 'tenant-a' })
    const gateway = createFakeIdentityGateway({ getIdentity: ok(identity) })
    const { store } = renderWithStore(
      <SessionGate>
        <AccessDenied />
      </SessionGate>,
      { deps: { gateway } },
    )
    await act(() => store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' })))

    await screen.findByText('Você não tem permissão para acessar esta área.')
    await act(flushPromises)
    await act(flushPromises)

    expect(gateway.calls.getIdentity).toHaveLength(2)
    expect(store.getState().identity.refreshing).toBe(false)
    expect(document.body.textContent).not.toMatch(/outra loja/i)
  })
})
