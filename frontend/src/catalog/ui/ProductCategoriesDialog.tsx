'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { useConfirmDiscard, useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { Dialog } from '../../shared/ui/Dialog'
import {
  buttonClass,
  dialogActionsClass,
  fieldClass,
  fieldHintClass,
  formErrorClass,
  inputClass,
  labelClass,
} from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { loadCategoryIndex } from '../application/categoryThunks'
import { replaceProductCategories } from '../application/productThunks'
import type { Category } from '../domain/category'
import {
  categoryChoices,
  filterChoices,
  isSelectionDirty,
  selectionFrom,
  toAssignment,
} from '../domain/productCategories'
import { selectCategoryIndex } from '../state/categorySelectors'
import { selectCanWriteProducts, selectProductCategories } from '../state/productSelectors'
import { CATALOG_MESSAGE_CLASS } from './catalogStyles'
import { productErrorMessage, type ProductMessage } from './productMessages'

const TRUNCATED_NOTICE = 'A loja tem mais de 1.000 categorias; nem todas aparecem nesta lista.'

export interface ProductCategoriesDialogProps {
  productId: string
  /** Associadas no momento em que o diálogo abriu: seleção inicial. */
  associated: readonly Category[]
  onClose: () => void
  onSaved: () => void
  /** Produto ou associações podem ter mudado: recarregar para conferência. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Escolha das categorias do produto; envia sempre a lista completa (FR-020b/c). */
export function ProductCategoriesDialog({
  productId,
  associated,
  onClose,
  onSaved,
  onRefresh,
  returnFocusFallback,
}: ProductCategoriesDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const index = useAppSelector(selectCategoryIndex)
  const current = useAppSelector(selectProductCategories)
  const canWrite = useAppSelector(selectCanWriteProducts)
  const [baseline] = useState(() => selectionFrom(associated))
  const [selection, setSelection] = useState<ReadonlySet<string>>(baseline)
  const [filter, setFilter] = useState('')
  const [message, setMessage] = useState<ProductMessage | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const filterRef = useRef<HTMLInputElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const ids = { filter: useId(), legend: useId(), notice: useId() }

  const reloadIndex = useCallback(() => {
    void dispatch(loadCategoryIndex())
  }, [dispatch])

  useEffect(() => {
    reloadIndex()
  }, [reloadIndex])

  useEffect(() => {
    if (message) (canWrite ? submitRef : cancelRef).current?.focus()
  }, [message, canWrite])

  // Associadas atuais (recarregadas após um 404) entram nas opções, mesmo fora do índice.
  const associatedNow = current.productId === productId ? current.items : associated
  const choices = useMemo(
    () => categoryChoices(index.items, associatedNow),
    [index.items, associatedNow],
  )
  const indexReady = index.status === 'ready'
  // Com o índice pronto, a seleção vale só para categorias que ainda existem.
  const effective = useMemo(() => {
    if (!indexReady) return selection
    const available = new Set(choices.map((choice) => choice.id))
    return new Set([...selection].filter((id) => available.has(id)))
  }, [indexReady, choices, selection])
  const visible = filterChoices(choices, filter, effective)

  useUnsavedChanges(isSelectionDirty(effective, baseline))

  function toggle(id: string, checked: boolean) {
    setSelection((previous) => {
      const next = new Set(previous)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  async function requestClose() {
    if (await confirmDiscard()) onClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canWrite || !indexReady) return
    submittingRef.current = true
    setSubmitting(true)
    setMessage(null)
    const result = await dispatch(
      replaceProductCategories({ productId, categoryIds: toAssignment(effective) }),
    )
    submittingRef.current = false
    setSubmitting(false)
    if (replaceProductCategories.fulfilled.match(result)) {
      onSaved()
      return
    }
    if (result.meta.discarded || !result.payload) return
    const error = result.payload
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    const next = productErrorMessage('categories', error)
    setMessage(next)
    if (error.kind === 'not_found') {
      // Nada mudou no servidor: recarrega produto, associações e índice; o diálogo fica.
      onRefresh()
      reloadIndex()
    } else if (next.uncertain) {
      onRefresh()
    }
  }

  let options
  if (index.status === 'failed') {
    options = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">
          {productErrorMessage('query', index.error ?? { kind: 'unexpected' }).text}
        </p>
        <button type="button" className={buttonClass()} onClick={reloadIndex}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (!indexReady) {
    options = <p className={CATALOG_MESSAGE_CLASS}>Carregando categorias…</p>
  } else if (visible.length === 0) {
    options = <p className={fieldHintClass}>Nenhuma categoria encontrada.</p>
  } else {
    options = (
      <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
        {visible.map((choice) => (
          <li key={choice.id}>
            <label className="flex items-center gap-2 py-1 text-sm wrap-anywhere">
              <input
                type="checkbox"
                checked={effective.has(choice.id)}
                onChange={(event) => toggle(choice.id, event.target.checked)}
              />
              {choice.name}
            </label>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <Dialog
      title="Editar categorias"
      onRequestClose={() => void requestClose()}
      initialFocusRef={filterRef}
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
          <label htmlFor={ids.filter} className={labelClass}>
            Filtrar categorias
          </label>
          <input
            ref={filterRef}
            id={ids.filter}
            className={inputClass}
            type="search"
            autoComplete="off"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
        </div>
        <fieldset
          className="flex min-w-0 flex-col gap-2"
          aria-describedby={index.truncated ? ids.notice : undefined}
        >
          <legend className={labelClass}>Categorias</legend>
          {indexReady && index.truncated && (
            <p id={ids.notice} className={fieldHintClass}>
              {TRUNCATED_NOTICE}
            </p>
          )}
          {options}
        </fieldset>
        {message && (
          <p className={formErrorClass} role="alert">
            {message.text}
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
            disabled={submitting || !canWrite || !indexReady}
          >
            Salvar categorias
          </button>
        </div>
      </form>
    </Dialog>
  )
}
