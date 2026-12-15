// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Dialog } from './Dialog'

afterEach(cleanup)

function Harness({
  onRequestClose = () => {},
  withInitialFocus = false,
  fallback = false,
}: {
  onRequestClose?: () => void
  withInitialFocus?: boolean
  fallback?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [showOpener, setShowOpener] = useState(true)
  const secondRef = useRef<HTMLButtonElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  return (
    <>
      <h1 ref={titleRef} tabIndex={-1}>
        Página
      </h1>
      {showOpener && (
        <button type="button" onClick={() => setOpen(true)}>
          Abrir
        </button>
      )}
      {open && (
        <Dialog
          title="Título do diálogo"
          description="Descrição do diálogo"
          initialFocusRef={withInitialFocus ? secondRef : undefined}
          returnFocusFallback={fallback ? () => titleRef.current : undefined}
          onRequestClose={onRequestClose}
        >
          <button type="button">Primeiro</button>
          <button ref={secondRef} type="button">
            Segundo
          </button>
          <button
            type="button"
            onClick={() => {
              setShowOpener(false)
              setOpen(false)
            }}
          >
            Fechar e remover
          </button>
          <button type="button" onClick={() => setOpen(false)}>
            Último
          </button>
        </Dialog>
      )}
    </>
  )
}

describe('Dialog', () => {
  it('é um diálogo modal com título e descrição associados', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Abrir' }))
    const dialog = screen.getByRole('dialog', { name: 'Título do diálogo' })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(dialog.getAttribute('aria-describedby')).toBeTruthy()
    expect(document.getElementById(dialog.getAttribute('aria-describedby')!)?.textContent).toBe(
      'Descrição do diálogo',
    )
  })

  it('foca o primeiro elemento focável ao abrir', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Abrir' }))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Primeiro' }))
  })

  it('foca o elemento indicado ao abrir', async () => {
    const user = userEvent.setup()
    render(<Harness withInitialFocus />)
    await user.click(screen.getByRole('button', { name: 'Abrir' }))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Segundo' }))
  })

  it('prende o Tab dentro do diálogo nos dois sentidos', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Abrir' }))
    screen.getByRole('button', { name: 'Último' }).focus()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Primeiro' }))
    await user.tab({ shift: true })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Último' }))
  })

  it('Escape pede o fechamento', async () => {
    const user = userEvent.setup()
    const onRequestClose = vi.fn()
    render(<Harness onRequestClose={onRequestClose} />)
    await user.click(screen.getByRole('button', { name: 'Abrir' }))
    await user.keyboard('{Escape}')
    expect(onRequestClose).toHaveBeenCalledTimes(1)
  })

  it('devolve o foco ao elemento que o abriu', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Abrir' }))
    await user.click(screen.getByRole('button', { name: 'Último' }))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Abrir' }))
  })

  it('sem o elemento que o abriu, foca o destino alternativo', async () => {
    const user = userEvent.setup()
    render(<Harness fallback />)
    await user.click(screen.getByRole('button', { name: 'Abrir' }))
    await user.click(screen.getByRole('button', { name: 'Fechar e remover' }))
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Página' }))
  })
})
