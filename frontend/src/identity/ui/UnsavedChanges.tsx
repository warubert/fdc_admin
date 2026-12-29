'use client'

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import {
  buttonClass,
  dialogActionsClass,
  dialogPanelClass,
  dialogTextClass,
  dialogTitleClass,
  overlayClass,
} from '../../shared/ui/styles'
import { UnsavedChangesContext, type UnsavedChangesContextValue } from './unsavedChangesContext'

/** Registro de formulários sujos e diálogo de confirmação; estado de interface, fora do Redux. */
export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const dirtyIds = useRef(new Set<string>())
  const [resolvePending, setResolvePending] = useState<((discard: boolean) => void) | null>(null)
  // Quem tinha o foco ao pedir a confirmação; guardado antes de o conteúdo ficar `inert`.
  const returnFocus = useRef<HTMLElement | null>(null)

  const value = useMemo<UnsavedChangesContextValue>(
    () => ({
      setDirty(id, dirty) {
        if (dirty) dirtyIds.current.add(id)
        else dirtyIds.current.delete(id)
      },
      isDirty: () => dirtyIds.current.size > 0,
      confirmDiscard() {
        if (dirtyIds.current.size === 0) return Promise.resolve(true)
        const active = document.activeElement
        returnFocus.current = active instanceof HTMLElement ? active : null
        return new Promise<boolean>((resolve) => setResolvePending(() => resolve))
      },
    }),
    [],
  )

  // Fechada a confirmação (e removido o `inert`), o foco volta a quem o tinha, se ainda existir.
  // Ao descartar, quem fecha o formulário pode movê-lo de novo para o próprio destino.
  const pending = resolvePending !== null
  useEffect(() => {
    if (pending) return
    const target = returnFocus.current
    returnFocus.current = null
    if (target?.isConnected) target.focus()
  }, [pending])

  function settle(discard: boolean) {
    resolvePending?.(discard)
    setResolvePending(null)
  }

  return (
    <UnsavedChangesContext.Provider value={value}>
      <div className="contents" inert={resolvePending !== null}>
        {children}
      </div>
      {resolvePending && (
        <ConfirmDiscardDialog onCancel={() => settle(false)} onConfirm={() => settle(true)} />
      )}
    </UnsavedChangesContext.Provider>
  )
}

function ConfirmDiscardDialog({
  onCancel,
  onConfirm,
}: {
  onCancel: () => void
  onConfirm: () => void
}) {
  const titleId = useId()
  const descriptionId = useId()
  const keepRef = useRef<HTMLButtonElement>(null)
  const discardRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    keepRef.current?.focus()
  }, [])

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onCancel()
      return
    }
    if (event.key !== 'Tab') return
    const first = keepRef.current
    const last = discardRef.current
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }

  return (
    <div className={overlayClass}>
      <div
        className={dialogPanelClass()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onKeyDown={handleKeyDown}
      >
        <h2 id={titleId} className={dialogTitleClass}>
          Descartar alterações?
        </h2>
        <p id={descriptionId} className={dialogTextClass}>
          As alterações não salvas serão perdidas.
        </p>
        <div className={dialogActionsClass}>
          <button ref={keepRef} type="button" className={buttonClass()} onClick={onCancel}>
            Continuar editando
          </button>
          <button
            ref={discardRef}
            type="button"
            className={buttonClass({ variant: 'danger' })}
            onClick={onConfirm}
          >
            Descartar alterações
          </button>
        </div>
      </div>
    </div>
  )
}
