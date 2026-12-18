'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { useConfirmDiscard, useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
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
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { createProduct, updateProduct } from '../application/productThunks'
import type { CatalogError } from '../domain/category'
import {
  draftFromProduct,
  isProductDraftDirty,
  toCreateProductInput,
  toUpdateProductInput,
  validateProductDraft,
  type Product,
  type ProductDraft,
} from '../domain/product'
import { selectCanWriteProducts } from '../state/productSelectors'
import { productErrorMessage, type ProductMessage } from './productMessages'

const EMPTY_DRAFT: ProductDraft = { name: '', slug: '' }
const NAME_REQUIRED = 'Informe o nome.'
const SLUG_HINT_CREATE = 'Opcional. Em branco, será gerado a partir do nome.'
const SLUG_HINT_EDIT = 'Alterar o nome não altera o slug. Em branco, o slug atual é mantido.'

export type ProductSaved = { kind: 'created' | 'updated'; id: string }

type ModeProps =
  | { mode: 'create' }
  | {
      mode: 'edit'
      product: Product
      /** O produto editado não existe mais na loja (`404`). */
      onUnavailable: () => void
    }

export type ProductFormDialogProps = ModeProps & {
  onClose: () => void
  onSaved: (saved: ProductSaved) => void
  /** Resultado incerto: os dados afetados precisam ser recarregados para conferência. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Formulário de produto em diálogo; rascunho e erros ficam no componente, fora do store. */
export function ProductFormDialog(props: ProductFormDialogProps) {
  const { onClose, onSaved, onRefresh, returnFocusFallback } = props
  const editing = props.mode === 'edit' ? props.product : null
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const [baseline] = useState<ProductDraft>(() =>
    editing ? draftFromProduct(editing) : EMPTY_DRAFT,
  )
  const [draft, setDraft] = useState<ProductDraft>(baseline)
  const [nameError, setNameError] = useState(false)
  const [message, setMessage] = useState<ProductMessage | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const slugRef = useRef<HTMLInputElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  // Escrita retirada com o diálogo aberto (403): mantém dados e mensagem, sem permitir envio.
  const canWrite = useAppSelector(selectCanWriteProducts)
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
        : submitRef.current
    target?.focus()
  }, [message, canWrite])

  useUnsavedChanges(isProductDraftDirty(draft, baseline))

  function update(patch: Partial<ProductDraft>) {
    setDraft((current) => ({ ...current, ...patch }))
  }

  async function requestClose() {
    if (await confirmDiscard()) onClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canWrite) return
    if (validateProductDraft(draft).name) {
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
    if (failure) handleFailure(failure)
  }

  /** `null` quando salvou (ou a resposta foi descartada pela troca de loja). */
  async function submitCreate(): Promise<CatalogError | null> {
    const result = await dispatch(createProduct(toCreateProductInput(draft)))
    if (createProduct.fulfilled.match(result)) {
      onSaved({ kind: 'created', id: result.payload.id })
      return null
    }
    return result.meta.discarded ? null : (result.payload ?? null)
  }

  async function submitUpdate(product: Product): Promise<CatalogError | null> {
    const input = toUpdateProductInput(draft, product)
    const result = await dispatch(updateProduct({ productId: product.id, input }))
    if (updateProduct.fulfilled.match(result)) {
      onSaved({ kind: 'updated', id: product.id })
      return null
    }
    return result.meta.discarded ? null : (result.payload ?? null)
  }

  function handleFailure(error: CatalogError) {
    // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    if (error.kind === 'not_found' && props.mode === 'edit') {
      props.onUnavailable()
      return
    }
    const next = productErrorMessage('save', error)
    setMessage(next)
    if (next.uncertain) onRefresh()
  }

  const slugMessage = message?.field === 'slug' ? message : null
  const generalMessage = message?.field === 'general' ? message : null

  return (
    <Dialog
      title={editing ? 'Editar produto' : 'Novo produto'}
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
            {editing ? 'Salvar alterações' : 'Criar produto'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
