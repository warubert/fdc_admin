'use client'

import { useId, useRef, useState, type FormEvent } from 'react'
import { useConfirmDiscard, useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { Dialog } from '../../shared/ui/Dialog'
import {
  buttonClass,
  dialogActionsClass,
  fieldClass,
  fieldErrorClass,
  fieldHintClass,
  inputClass,
  labelClass,
} from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { replaceSpecificationContent } from '../application/specificationThunks'
import type { SpecificationVersion } from '../domain/specification'
import { toContentRequest, withNotes } from '../domain/specificationContent'
import { NOTES_MAX, normalizeNotes, validateNotes } from '../domain/specificationDraft'
import { selectCanManageSpecifications } from '../state/specificationSelectors'
import { FIELD_ERRORS } from './specificationMessages'
import { useWriteAction } from './useWriteAction'
import { WriteFailure } from './WriteFailure'

export interface NotesDialogProps {
  version: SpecificationVersion
  onClose: () => void
  onSaved: (version: SpecificationVersion) => void
  /** Conteúdo desatualizado ou resultado incerto: recarregar a versão. */
  onReload: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** "Editar observação": salva na hora o conteúdo inteiro com a observação nova. */
export function NotesDialog({
  version,
  onClose,
  onSaved,
  onReload,
  returnFocusFallback,
}: NotesDialogProps) {
  const dispatch = useAppDispatch()
  const confirmDiscard = useConfirmDiscard()
  const canManage = useAppSelector(selectCanManageSpecifications)
  const write = useWriteAction()
  const [baseline] = useState(version.notes ?? '')
  const [notes, setNotes] = useState(baseline)
  const [error, setError] = useState<string | null>(null)
  const notesRef = useRef<HTMLTextAreaElement>(null)
  const notesId = useId()
  const errorId = useId()
  const hintId = useId()
  const dirty = notes !== baseline

  useUnsavedChanges(dirty)

  async function requestClose() {
    if (!dirty || (await confirmDiscard())) onClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (write.submitting || !canManage) return
    if (validateNotes(notes)) {
      setError(FIELD_ERRORS.notes.too_long)
      return
    }
    setError(null)
    const request = withNotes(toContentRequest(version), normalizeNotes(notes))
    const outcome = await write.run<SpecificationVersion>('save', () =>
      dispatch(replaceSpecificationContent({ id: version.id, request })),
    )
    if (outcome?.kind === 'done') onSaved(outcome.value)
  }

  return (
    <Dialog
      title="Editar observação"
      onRequestClose={() => void requestClose()}
      initialFocusRef={notesRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        aria-label="Editar observação"
        className="flex flex-col gap-3.5"
        onSubmit={(event) => void handleSubmit(event)}
        aria-busy={write.submitting}
        noValidate
      >
        <div className={fieldClass}>
          <label htmlFor={notesId} className={labelClass}>
            Observação
          </label>
          <textarea
            ref={notesRef}
            id={notesId}
            className={inputClass}
            rows={4}
            maxLength={NOTES_MAX}
            value={notes}
            readOnly={write.submitting}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : hintId}
            onChange={(event) => setNotes(event.target.value)}
          />
          {error ? (
            <p id={errorId} className={fieldErrorClass}>
              {error}
            </p>
          ) : (
            <p id={hintId} className={fieldHintClass}>
              Até 1.000 caracteres.
            </p>
          )}
        </div>
        <WriteFailure failure={write.failure} onReload={onReload} />
        <div className={dialogActionsClass}>
          <button
            type="button"
            className={buttonClass()}
            disabled={write.submitting}
            onClick={() => void requestClose()}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className={buttonClass({ variant: 'primary' })}
            disabled={write.submitting || !canManage}
          >
            Salvar
          </button>
        </div>
      </form>
    </Dialog>
  )
}
