// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react'
import type { AnchorHTMLAttributes } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithStore } from '../../test/renderWithStore'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../application/testing/fakeIdentityGateway'
import { loadIdentity } from '../application/thunks'
import { AdminShell } from './AdminShell'
import { UnsavedChangesProvider } from './UnsavedChanges'
import { useUnsavedChanges } from './unsavedChangesContext'

const { push, followed } = vi.hoisted(() => ({ push: vi.fn(), followed: vi.fn() }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push }),
  usePathname: () => '/frete',
}))

// O `Link` real só chama `onNavigate` com o roteador do App Router montado; este reproduz o
// contrato: navega a menos que `onNavigate` chame `preventDefault`.
vi.mock('next/link', () => ({
  default: ({
    href,
    onNavigate,
    children,
    ...rest
  }: AnchorHTMLAttributes<HTMLAnchorElement> & {
    onNavigate?: (event: { preventDefault: () => void }) => void
  }) => (
    <a
      {...rest}
      href={href}
      onClick={(event) => {
        event.preventDefault()
        let prevented = false
        onNavigate?.({ preventDefault: () => (prevented = true) })
        if (!prevented) followed(href)
      }}
    >
      {children}
    </a>
  ),
}))

afterEach(() => {
  cleanup()
  push.mockReset()
  followed.mockReset()
})

function Form({ dirty }: { dirty: boolean }) {
  useUnsavedChanges(dirty)
  return <p>Formulário</p>
}

async function setup(dirty: boolean) {
  const identity = buildIdentity({
    activeTenantId: 'tenant-a',
    memberships: [membership({ permissions: ['catalog.products.read'] })],
  })
  const rendered = renderWithStore(
    <UnsavedChangesProvider>
      <AdminShell>
        <Form dirty={dirty} />
      </AdminShell>
    </UnsavedChangesProvider>,
    { deps: { gateway: createFakeIdentityGateway({ getIdentity: ok(identity) }) } },
  )
  await act(() => rendered.store.dispatch(loadIdentity()))
  return rendered
}

const links = ['Produtos', 'FDC Admin, início'] as const

describe('AdminShell com alterações não salvas', () => {
  it.each(links)('"%s": cancelar mantém a página', async (name) => {
    const { user } = await setup(true)
    await user.click(screen.getByRole('link', { name }))
    expect(screen.getByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Continuar editando' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(push).not.toHaveBeenCalled()
    expect(followed).not.toHaveBeenCalled()
  })

  it.each([
    ['Produtos', '/produtos'],
    ['FDC Admin, início', '/'],
  ])('"%s": confirmar navega', async (name, href) => {
    const { user } = await setup(true)
    await user.click(screen.getByRole('link', { name }))
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))
    expect(push).toHaveBeenCalledWith(href)
  })

  it.each(links)('"%s": sem formulário sujo navega direto', async (name) => {
    const { user } = await setup(false)
    await user.click(screen.getByRole('link', { name }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(followed).toHaveBeenCalledTimes(1)
    expect(push).not.toHaveBeenCalled()
  })
})
