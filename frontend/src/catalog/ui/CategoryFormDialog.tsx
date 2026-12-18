'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Dialog } from '../../shared/ui/Dialog'
import {
  buttonClass,
  dialogActionsClass,
  fieldClass,
  fieldErrorClass,
  fieldHintClass,
  formErrorClass,
  inputClass,
  labelClass,
} from '../../shared/ui/styles'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { useConfirmDiscard, useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { createCategory, loadCategoryIndex, updateCategory } from '../application/categoryThunks'
import {
  draftFromCategory,
  isDraftDirty,
  toCreateInput,
  toUpdateInput,
  validateCategoryDraft,
  type CatalogError,
  type Category,
  type CategoryDraft,
} from '../domain/category'
import { selectCanWriteCategories } from '../state/categorySelectors'
import { categoryErrorMessage, type CategoryMessage } from './categoryMessages'
import { ParentCategoryField } from './ParentCategoryField'

const EMPTY_DRAFT: CategoryDraft = { name: '', slug: '', parentId: null }
const NAME_REQUIRED = 'Informe o nome.'
const SLUG_HINT_CREATE = 'Opcional. Em branco, será gerado a partir do nome.'
const SLUG_HINT_EDIT = 'Alterar o nome não altera o slug. Em branco, o slug atual é mantido.'

export type CategorySavedKind = 'created' | 'updated'

type ModeProps =
  | { mode: 'create' }
  | {
      mode: 'edit'
      category: Category
      /** A categoria editada não existe mais na loja (research R5). */
      onGone: () => void
    }

export type CategoryFormDialogProps = ModeProps & {
  onClose: () => void
  onSaved: (kind: CategorySavedKind) => void
  /** Resultado incerto: a página e o índice precisam ser recarregados para conferência. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Formulário de categoria em diálogo; rascunho e erros ficam no componente, fora do store. */
export function CategoryFormDialog(props: CategoryFormDialogProps) {
  const { onClose, onSaved, onRefresh, returnFocusFallback } = props
  const editing = props.mode === 'edit' ? props.category : null
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const [baseline] = useState<CategoryDraft>(() =>
    editing ? draftFromCategory(editing) : EMPTY_DRAFT,
  )
  const [draft, setDraft] = useState<CategoryDraft>(baseline)
  const [nameError, setNameError] = useState(false)
  const [message, setMessage] = useState<CategoryMessage | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const slugRef = useRef<HTMLInputElement>(null)
  const parentRef = useRef<HTMLSelectElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  // Escrita retirada com o diálogo aberto (403): mantém dados e mensagem, sem permitir envio.
  const canWrite = useAppSelector(selectCanWriteCategories)
  const ids = {
    name: useId(),
    nameError: useId(),
    slug: useId(),
    slugHint: useId(),
    slugError: useId(),
  }

  // Após uma recusa, o foco vai ao campo com erro ou volta ao botão de envio.
  useEffect(() => {
    if (!message) return
    const target = !canWrite
      ? cancelRef.current
      : message.field === 'slug'
        ? slugRef.current
        : message.field === 'parent'
          ? parentRef.current
          : submitRef.current
    target?.focus()
  }, [message, canWrite])

  const dirty = isDraftDirty(draft, baseline)
  useUnsavedChanges(dirty)

  function update(patch: Partial<CategoryDraft>) {
    setDraft((current) => ({ ...current, ...patch }))
  }

  async function requestClose() {
    if (await confirmDiscard()) onClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canWrite) return
    if (validateCategoryDraft(draft).name) {
      setNameError(true)
      nameRef.current?.focus()
      return
    }
    setNameError(false)
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    const failure = editing ? await submitUpdate(editing) : await submitCreate()
    submittingRef.current = false
    setSubmitting(false)
    if (failure) await handleFailure(failure)
  }

  /** `null` quando salvou (ou a resposta foi descartada pela troca de loja). */
  async function submitCreate(): Promise<CatalogError | null> {
    const result = await dispatch(createCategory(toCreateInput(draft)))
    if (createCategory.fulfilled.match(result)) {
      onSaved('created')
      return null
    }
    return result.meta.discarded ? null : (result.payload ?? null)
  }

  async function submitUpdate(category: Category): Promise<CatalogError | null> {
    const input = toUpdateInput(draft, category)
    const result = await dispatch(updateCategory({ id: category.id, input }))
    if (updateCategory.fulfilled.match(result)) {
      onSaved('updated')
      return null
    }
    return result.meta.discarded ? null : (result.payload ?? null)
  }

  async function handleFailure(error: CatalogError) {
    // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    const parentChanged = editing !== null && draft.parentId !== editing.parentId
    if (error.kind === 'not_found') {
      const reload = await dispatch(loadCategoryIndex())
      if (editing) {
        // 404 ambíguo na edição: a categoria ou o pai sumiu (research R5).
        if (loadCategoryIndex.rejected.match(reload) && reload.meta.discarded) return
        const stillExists =
          loadCategoryIndex.fulfilled.match(reload) &&
          reload.payload.items.some((item) => item.id === editing.id)
        if (!stillExists && props.mode === 'edit') {
          props.onGone()
          return
        }
      }
    } else if (error.kind === 'validation' && parentChanged) {
      void dispatch(loadCategoryIndex())
    }
    const next = categoryErrorMessage(editing ? 'update' : 'create', error, { parentChanged })
    setMessage(next)
    if (next.uncertain) onRefresh()
  }

  const slugMessage = message?.field === 'slug' ? message : null
  const parentMessage = message?.field === 'parent' ? message : null
  const generalMessage = message?.field === 'general' ? message : null

  return (
    <Dialog
      title={editing ? 'Editar categoria' : 'Nova categoria'}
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
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? ids.nameError : undefined}
            onChange={(event) => update({ name: event.target.value })}
          />
          {nameError && (
            <p id={ids.nameError} className={fieldErrorClass}>
              {NAME_REQUIRED}
            </p>
          )}
        </div>
        <div className={fieldClass}>
          <label htmlFor={ids.slug} className={labelClass}>
            Slug
          </label>
          <input
            ref={slugRef}
            id={ids.slug}
            className={inputClass}
            type="text"
            autoComplete="off"
            value={draft.slug}
            aria-invalid={slugMessage ? true : undefined}
            aria-describedby={[slugMessage ? ids.slugError : null, ids.slugHint]
              .filter(Boolean)
              .join(' ')}
            onChange={(event) => update({ slug: event.target.value })}
          />
          {slugMessage && (
            <p id={ids.slugError} className={fieldErrorClass}>
              {slugMessage.text}
            </p>
          )}
          <p id={ids.slugHint} className={fieldHintClass}>
            {editing ? SLUG_HINT_EDIT : SLUG_HINT_CREATE}
          </p>
        </div>
        <ParentCategoryField
          value={draft.parentId}
          onChange={(parentId) => update({ parentId })}
          editingId={editing?.id}
          currentParentId={editing?.parentId}
          error={parentMessage?.text}
          selectRef={parentRef}
        />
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
            disabled={submitting || !canWrite}
          >
            {editing ? 'Salvar alterações' : 'Criar categoria'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
