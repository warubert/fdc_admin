// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { UnsavedChangesProvider } from './UnsavedChanges'
import { useConfirmDiscard, useUnsavedChanges } from './unsavedChangesContext'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function DirtyForm() {
  const [dirty, setDirty] = useState(false)
  useUnsavedChanges(dirty)
  return (
    <label>
      <input type="checkbox" checked={dirty} onChange={(e) => setDirty(e.target.checked)} />
      Alterado
    </label>
  )
}

function Action() {
  const confirmDiscard = useConfirmDiscard()
  const [result, setResult] = useState('nenhum')
  return (
    <>
      <button type="button" onClick={async () => setResult(String(await confirmDiscard()))}>
        Ação
      </button>
      <output>{result}</output>
    </>
  )
}

function setup({ withForm = true, strict = false } = {}) {
  const user = userEvent.setup()
  const tree = (
    <UnsavedChangesProvider>
      {withForm && <DirtyForm />}
      <Action />
    </UnsavedChangesProvider>
  )
  render(strict ? <StrictMode>{tree}</StrictMode> : tree)
  return user
}

/** Como no navegador, `focus()` não alcança elementos dentro de um contêiner `inert`. */
function ignoreFocusInsideInert() {
  const focus = HTMLElement.prototype.focus
  vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (
    this: HTMLElement,
    options?: FocusOptions,
  ) {
    if (!this.closest('[inert]')) focus.call(this, options)
  })
}

describe('UnsavedChanges', () => {
  it('confirma sem diálogo quando não há formulário sujo', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Ação' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('true')
  })

  it('pede confirmação com formulário sujo e descarta ao confirmar', async () => {
    const user = setup()
    await user.click(screen.getByLabelText('Alterado'))
    await user.click(screen.getByRole('button', { name: 'Ação' }))

    const dialog = screen.getByRole('dialog', { name: 'Descartar alterações?' })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('true')
  })

  it('cancela com "Continuar editando"', async () => {
    const user = setup()
    await user.click(screen.getByLabelText('Alterado'))
    await user.click(screen.getByRole('button', { name: 'Ação' }))
    await user.click(screen.getByRole('button', { name: 'Continuar editando' }))
    expect(screen.getByRole('status').textContent).toBe('false')
  })

  it('prende o foco no diálogo e cancela com Esc', async () => {
    const user = setup()
    await user.click(screen.getByLabelText('Alterado'))
    await user.click(screen.getByRole('button', { name: 'Ação' }))

    const keep = screen.getByRole('button', { name: 'Continuar editando' })
    const discard = screen.getByRole('button', { name: 'Descartar alterações' })
    expect(document.activeElement).toBe(keep)
    await user.tab()
    expect(document.activeElement).toBe(discard)
    await user.tab()
    expect(document.activeElement).toBe(keep)
    await user.tab({ shift: true })
    expect(document.activeElement).toBe(discard)

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('false')
  })

  it.each([
    [
      '"Continuar editando"',
      async (user: ReturnType<typeof userEvent.setup>) =>
        user.click(screen.getByRole('button', { name: 'Continuar editando' })),
    ],
    ['Esc', async (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}')],
  ])('devolve o foco ao controle de origem ao cancelar com %s', async (_, cancel) => {
    // O app roda em Strict Mode no desenvolvimento: efeitos de montagem são executados duas vezes.
    ignoreFocusInsideInert()
    const user = setup({ strict: true })
    await user.click(screen.getByLabelText('Alterado'))
    const action = screen.getByRole('button', { name: 'Ação' })
    await user.click(action)
    expect(screen.getByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()

    await cancel(user)

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(action)
  })

  it('deixa de exigir confirmação quando o formulário volta a ficar limpo', async () => {
    const user = setup()
    await user.click(screen.getByLabelText('Alterado'))
    await user.click(screen.getByLabelText('Alterado'))
    await user.click(screen.getByRole('button', { name: 'Ação' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('fora do provider confirma sem diálogo', async () => {
    const user = userEvent.setup()
    render(<Action />)
    await user.click(screen.getByRole('button', { name: 'Ação' }))
    expect(screen.getByRole('status').textContent).toBe('true')
  })
})
