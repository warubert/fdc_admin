'use client'

import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import {
  dialogPanelClass,
  dialogTextClass,
  dialogTitleClass,
  overlayClass,
  type DialogSize,
} from './styles'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export interface DialogProps {
  title: string
  description?: ReactNode
  children: ReactNode
  /** Escape (e quem usa o diálogo decide se fecha, por exemplo após confirmar o descarte). */
  onRequestClose: () => void
  /** Elemento que recebe o foco ao abrir; padrão: o primeiro focável. */
  initialFocusRef?: RefObject<HTMLElement | null>
  /** Destino do foco ao fechar quando o elemento que abriu o diálogo não existe mais. */
  returnFocusFallback?: () => HTMLElement | null
  /** Largura máxima: `md` (padrão) ou `lg`, para formulários. */
  size?: DialogSize
}

/** Diálogo modal acessível: foco inicial, Tab preso, Escape e foco devolvido ao fechar. */
export function Dialog({
  title,
  description,
  children,
  onRequestClose,
  initialFocusRef,
  returnFocusFallback,
  size = 'md',
}: DialogProps) {
  const titleId = useId()
  const descriptionId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  // Lidos ao desmontar: guardados em ref para não refazer o efeito a cada renderização.
  const fallbackRef = useRef(returnFocusFallback)
  useEffect(() => {
    fallbackRef.current = returnFocusFallback
  }, [returnFocusFallback])

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const target =
      initialFocusRef?.current ?? dialogRef.current?.querySelector<HTMLElement>(FOCUSABLE)
    target?.focus()
    return () => {
      const destination = previous?.isConnected ? previous : fallbackRef.current?.()
      destination?.focus?.()
    }
    // O foco inicial é decidido só ao abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onRequestClose()
      return
    }
    if (event.key !== 'Tab') return
    const focusable = [...(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])]
    if (focusable.length === 0) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <div className={overlayClass}>
      <div
        ref={dialogRef}
        className={dialogPanelClass(size)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        onKeyDown={handleKeyDown}
      >
        <h2 id={titleId} className={dialogTitleClass}>
          {title}
        </h2>
        {description && (
          <p id={descriptionId} className={dialogTextClass}>
            {description}
          </p>
        )}
        {children}
      </div>
    </div>
  )
}
