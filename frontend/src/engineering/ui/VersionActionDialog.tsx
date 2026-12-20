'use client'

import { useRef, type ReactNode } from 'react'
import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass } from '../../shared/ui/styles'
import { useAppSelector } from '../../store/hooks'
import { selectCanManageSpecifications } from '../state/specificationSelectors'
import type { EngineeringOperation } from './specificationMessages'
import { useWriteAction } from './useWriteAction'
import { WriteFailure } from './WriteFailure'

export interface VersionActionDialogProps<T> {
  title: string
  description: ReactNode
  confirmLabel: string
  tone?: 'primary' | 'danger'
  operation: EngineeringOperation
  /** Faz a escrita (um único envio por confirmação) e devolve o resultado do thunk. */
  perform: () => Promise<{ meta: object; payload?: unknown }>
  onDone: (value: T) => void
  onClose: () => void
  /** Conteúdo desatualizado ou resultado incerto: recarregar a versão. */
  onReload: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/**
 * Confirmação de uma ação sobre a versão (aprovar, tornar obsoleta, excluir, remover linha).
 * Um envio por confirmação; a recusa fica no diálogo com "Recarregar versão" quando cabe.
 */
export function VersionActionDialog<T>({
  title,
  description,
  confirmLabel,
  tone = 'primary',
  operation,
  perform,
  onDone,
  onClose,
  onReload,
  returnFocusFallback,
}: VersionActionDialogProps<T>) {
  const canManage = useAppSelector(selectCanManageSpecifications)
  const write = useWriteAction()
  const cancelRef = useRef<HTMLButtonElement>(null)

  async function handleConfirm() {
    if (write.submitting || !canManage) return
    const outcome = await write.run<T>(operation, perform)
    if (outcome?.kind === 'done') onDone(outcome.value)
  }

  return (
    <Dialog
      title={title}
      description={description}
      onRequestClose={() => {
        if (!write.submitting) onClose()
      }}
      initialFocusRef={cancelRef}
      returnFocusFallback={returnFocusFallback}
    >
      <div aria-busy={write.submitting} className="flex flex-col gap-3.5">
        <WriteFailure failure={write.failure} onReload={onReload} />
        <div className={dialogActionsClass}>
          <button
            ref={cancelRef}
            type="button"
            className={buttonClass()}
            disabled={write.submitting}
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="button"
            className={buttonClass({ variant: tone === 'danger' ? 'danger' : 'primary' })}
            disabled={write.submitting || !canManage}
            onClick={() => void handleConfirm()}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
