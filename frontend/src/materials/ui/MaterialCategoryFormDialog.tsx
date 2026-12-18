'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { CatalogError } from '../../catalog/domain/category'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { useConfirmDiscard, useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { Dialog } from '../../shared/ui/Dialog'
import {
  buttonClass,
  dialogActionsClass,
  fieldClass,
  fieldErrorClass,
  formErrorClass,
  inputClass,
  labelClass,
} from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import {
  createMaterialCategory,
  renameMaterialCategory,
} from '../application/materialCategoryThunks'
import {
  toMaterialCategoryInput,
  validateMaterialCategoryDraft,
  type MaterialCategory,
  type MaterialCategoryDraft,
} from '../domain/materialCategory'
import { selectCanManageMaterials } from '../state/materialSelectors'
import { materialErrorMessage, type MaterialMessage } from './materialMessages'

export type MaterialCategorySavedKind = 'created' | 'renamed'

type ModeProps =
  | { mode: 'create' }
  | {
      mode: 'edit'
      category: MaterialCategory
      /** A categoria renomeada não existe mais na loja (`404`). */
      onGone: () => void
    }

export type MaterialCategoryFormDialogProps = ModeProps & {
  onClose: () => void
  onSaved: (kind: MaterialCategorySavedKind) => void
  /** Resultado incerto: a lista precisa ser recarregada para conferência. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

const NAME_ERRORS = {
  required: 'Informe o nome.',
  too_long: 'Use no máximo 100 caracteres.',
} as const

/** Formulário de categoria de material em diálogo; rascunho e erros ficam no componente. */
export function MaterialCategoryFormDialog(props: MaterialCategoryFormDialogProps) {
  const { onClose, onSaved, onRefresh, returnFocusFallback } = props
  const editing = props.mode === 'edit' ? props.category : null
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const [baseline] = useState<MaterialCategoryDraft>({ name: editing?.name ?? '' })
  const [draft, setDraft] = useState<MaterialCategoryDraft>(baseline)
  const [nameError, setNameError] = useState<keyof typeof NAME_ERRORS | null>(null)
  const [message, setMessage] = useState<MaterialMessage | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  // Escrita retirada com o diálogo aberto (403): mantém dados e mensagem, sem permitir envio.
  const canManage = useAppSelector(selectCanManageMaterials)
  const ids = { name: useId(), nameError: useId() }

  useEffect(() => {
    if (!message) return
    const target = !canManage
      ? cancelRef.current
      : message.field === 'name'
        ? nameRef.current
        : submitRef.current
    target?.focus()
  }, [message, canManage])

  const dirty = draft.name !== baseline.name
  useUnsavedChanges(dirty)

  async function requestClose() {
    if (await confirmDiscard()) onClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canManage) return
    const invalid = validateMaterialCategoryDraft(draft).name
    if (invalid) {
      setNameError(invalid)
      nameRef.current?.focus()
      return
    }
    setNameError(null)
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    const input = toMaterialCategoryInput(draft)
    const result = editing
      ? await dispatch(renameMaterialCategory({ id: editing.id, input }))
      : await dispatch(createMaterialCategory(input))
    submittingRef.current = false
    setSubmitting(false)
    if (result.meta.requestStatus === 'fulfilled') {
      onSaved(editing ? 'renamed' : 'created')
      return
    }
    if (result.meta.discarded || !result.payload) return
    handleFailure(result.payload as CatalogError)
  }

  function handleFailure(error: CatalogError) {
    // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    if (error.kind === 'not_found' && props.mode === 'edit') {
      props.onGone()
      return
    }
    const next = materialErrorMessage('category_save', error)
    setMessage(next)
    if (next.uncertain) onRefresh()
  }

  const nameMessage = message?.field === 'name' ? message.text : null
  const shownNameError = nameError ? NAME_ERRORS[nameError] : nameMessage
  const generalMessage = message?.field === 'general' ? message : null

  return (
    <Dialog
      title={editing ? 'Renomear categoria de material' : 'Nova categoria de material'}
      onRequestClose={() => void requestClose()}
      initialFocusRef={nameRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        className="flex flex-col gap-3.5"
        onSubmit={handleSubmit}
        aria-busy={submitting}
        noValidate
      >
        <div className={fieldClass}>
          <label htmlFor={ids.name} className={labelClass}>
            Nome (obrigatório)
          </label>
          <input
            ref={nameRef}
            id={ids.name}
            className={inputClass}
            type="text"
            autoComplete="off"
            value={draft.name}
            aria-invalid={shownNameError ? true : undefined}
            aria-describedby={shownNameError ? ids.nameError : undefined}
            onChange={(event) => setDraft({ name: event.target.value })}
          />
          {shownNameError && (
            <p id={ids.nameError} className={fieldErrorClass}>
              {shownNameError}
            </p>
          )}
        </div>
        {generalMessage && (
          <p className={formErrorClass} role="alert">
            {generalMessage.text}
          </p>
        )}
        <div className={dialogActionsClass}>
          <button
            ref={cancelRef}
            type="button"
            className={buttonClass()}
            onClick={() => void requestClose()}
          >
            Cancelar
          </button>
          <button
            ref={submitRef}
            type="submit"
            className={buttonClass({ variant: 'primary' })}
            disabled={submitting || !canManage}
          >
            {editing ? 'Salvar alterações' : 'Criar categoria'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
