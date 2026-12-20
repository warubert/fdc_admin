'use client'

import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import type { Product } from '../../catalog/domain/product'
import { formatVariantOptions, type Variant } from '../../catalog/domain/variant'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { useConfirmDiscard, useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import type { ResourceIndex } from '../../resources/application/indexPages'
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
import {
  loadCopyProducts,
  loadCopyVariants,
  loadCopyVersions,
} from '../application/referenceThunks'
import { createVersion, issueVersionIdempotencyKey } from '../application/specificationThunks'
import type { SpecificationVersion, SpecificationVersionSummary } from '../domain/specification'
import { VERSION_STATUS_LABELS } from '../domain/specificationFormat'
import { NOTES_MAX, normalizeNotes } from '../domain/specificationDraft'
import { nextVersionIntent, type VersionIntent } from '../domain/versionIntent'
import { selectCanManageSpecifications } from '../state/specificationSelectors'
import { outcomeOf } from './outcome'
import { engineeringErrorMessage } from './specificationMessages'

export interface CopyVersionDialogProps {
  /** Variante de destino: recebe o novo rascunho. */
  variantId: string
  onClose: () => void
  onCreated: (versionId: string) => void
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

type Load<T> =
  { status: 'loading' } | { status: 'failed' } | { status: 'ready'; index: ResourceIndex<T> }

const REFRESH_REASONS = ['draft_already_exists', 'archived_variant', 'idempotency_key_reused']
const LOAD_ERROR = 'Não foi possível carregar. Tente novamente.'

/** Remove acentos e caixa para o filtro por nome (sem `Intl`). */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/** A vigente (aprovada) no topo; o restante na ordem recebida. */
function approvedFirst(versions: readonly SpecificationVersionSummary[]) {
  return [
    ...versions.filter((version) => version.status === 'approved'),
    ...versions.filter((version) => version.status !== 'approved'),
  ]
}

function versionLabel(version: SpecificationVersionSummary): string {
  const status = VERSION_STATUS_LABELS[version.status]
  return `Versão ${version.versionNumber} — ${status}${version.status === 'approved' ? ' · Vigente' : ''}`
}

/**
 * "Copiar de outra variante": produto → variante → versão (qualquer estado), tudo em estado
 * local do diálogo (nada vai ao store). A cópia é uma criação com `sourceVersionId` e uma
 * chave de idempotência por intenção.
 */
export function CopyVersionDialog({
  variantId,
  onClose,
  onCreated,
  onRefresh,
  returnFocusFallback,
}: CopyVersionDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const canManage = useAppSelector(selectCanManageSpecifications)
  const [products, setProducts] = useState<Load<Product>>({ status: 'loading' })
  const [variants, setVariants] = useState<Load<Variant> | null>(null)
  const [versions, setVersions] = useState<Load<SpecificationVersionSummary> | null>(null)
  const [productId, setProductId] = useState<string | null>(null)
  const [sourceVariantId, setSourceVariantId] = useState<string | null>(null)
  const [sourceVersionId, setSourceVersionId] = useState<string | null>(null)
  const [filter, setFilter] = useState('')
  const [notes, setNotes] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [retry, setRetry] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const intentRef = useRef<VersionIntent | null>(null)
  const filterRef = useRef<HTMLInputElement>(null)
  const filterId = useId()
  const notesId = useId()
  const hintId = useId()
  const dirty = productId !== null || notes !== ''

  useUnsavedChanges(dirty)

  async function loadProducts() {
    const outcome = outcomeOf<ResourceIndex<Product>>(await dispatch(loadCopyProducts()))
    if (outcome.kind === 'discarded') return
    setProducts(
      outcome.kind === 'done' ? { status: 'ready', index: outcome.value } : { status: 'failed' },
    )
  }

  async function loadVariants(id: string) {
    const outcome = outcomeOf<ResourceIndex<Variant>>(
      await dispatch(loadCopyVariants({ productId: id })),
    )
    if (outcome.kind === 'discarded') return
    setVariants(
      outcome.kind === 'done' ? { status: 'ready', index: outcome.value } : { status: 'failed' },
    )
  }

  async function loadVersions(id: string) {
    const outcome = outcomeOf<ResourceIndex<SpecificationVersionSummary>>(
      await dispatch(loadCopyVersions({ variantId: id })),
    )
    if (outcome.kind === 'discarded') return
    setVersions(
      outcome.kind === 'done' ? { status: 'ready', index: outcome.value } : { status: 'failed' },
    )
  }

  const fetchProducts = () => {
    setProducts({ status: 'loading' })
    void loadProducts()
  }
  const fetchVariants = (id: string) => {
    setVariants({ status: 'loading' })
    void loadVariants(id)
  }
  const fetchVersions = (id: string) => {
    setVersions({ status: 'loading' })
    void loadVersions(id)
  }

  // Carga inicial; o reenvio é feito pelo botão "Tentar de novo".
  useEffect(() => {
    let active = true
    void dispatch(loadCopyProducts()).then((result) => {
      if (!active) return
      const outcome = outcomeOf<ResourceIndex<Product>>(result)
      if (outcome.kind === 'discarded') return
      setProducts(
        outcome.kind === 'done' ? { status: 'ready', index: outcome.value } : { status: 'failed' },
      )
    })
    return () => {
      active = false
    }
  }, [dispatch])

  const visibleProducts = useMemo(() => {
    if (products.status !== 'ready') return []
    const needle = fold(filter.trim())
    return products.index.items.filter((product) => fold(product.name).includes(needle))
  }, [products, filter])

  const sourceVariants = useMemo(
    () =>
      variants?.status === 'ready'
        ? variants.index.items.filter((variant) => variant.id !== variantId)
        : [],
    [variants, variantId],
  )

  async function requestClose() {
    if (!dirty || (await confirmDiscard())) onClose()
  }

  function chooseProduct(id: string) {
    setProductId(id)
    setSourceVariantId(null)
    setSourceVersionId(null)
    setVersions(null)
    setMessage(null)
    setRetry(false)
    fetchVariants(id)
  }

  function chooseVariant(id: string) {
    setSourceVariantId(id)
    setSourceVersionId(null)
    setMessage(null)
    setRetry(false)
    fetchVersions(id)
  }

  function back() {
    setMessage(null)
    setRetry(false)
    if (sourceVariantId !== null) {
      setSourceVariantId(null)
      setSourceVersionId(null)
      setVersions(null)
    } else {
      setProductId(null)
      setVariants(null)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canManage || sourceVersionId === null) return
    const request = { variantId, sourceVersionId, notes: normalizeNotes(notes) }
    const intent = nextVersionIntent(intentRef.current, request, () =>
      dispatch(issueVersionIdempotencyKey()),
    )
    intentRef.current = intent
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    const outcome = outcomeOf<SpecificationVersion>(
      await dispatch(
        createVersion({
          variantId,
          idempotencyKey: intent.key,
          request: { sourceVersionId, notes: request.notes },
        }),
      ),
    )
    submittingRef.current = false
    setSubmitting(false)
    if (outcome.kind === 'done') {
      intentRef.current = null
      onCreated(outcome.value.id)
      return
    }
    if (outcome.kind === 'discarded') return
    const { error } = outcome
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    const next = engineeringErrorMessage('create', error)
    if (error.reason === 'idempotency_key_reused') intentRef.current = null
    setMessage(next.text)
    setRetry(next.uncertain)
    if (next.uncertain || (error.reason && REFRESH_REASONS.includes(error.reason))) onRefresh()
  }

  const step = productId === null ? 'product' : sourceVariantId === null ? 'variant' : 'version'

  return (
    <Dialog
      title="Copiar de outra variante"
      description="Escolha a versão de outra variante para copiar como novo rascunho."
      onRequestClose={() => void requestClose()}
      initialFocusRef={filterRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        aria-label="Copiar de outra variante"
        className="flex flex-col gap-3.5"
        onSubmit={(event) => void handleSubmit(event)}
        aria-busy={submitting}
        noValidate
      >
        {step === 'product' && (
          <section aria-labelledby={`${filterId}-title`} className="flex flex-col gap-3">
            <h3 id={`${filterId}-title`} className={labelClass}>
              Produto
            </h3>
            <div className={fieldClass}>
              <label htmlFor={filterId} className={labelClass}>
                Filtrar produtos por nome
              </label>
              <input
                ref={filterRef}
                id={filterId}
                type="text"
                className={inputClass}
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              />
            </div>
            {products.status === 'loading' && <p role="status">Carregando…</p>}
            {products.status === 'failed' && <LoadFailure onRetry={() => fetchProducts()} />}
            {products.status === 'ready' && (
              <>
                {products.index.truncated && (
                  <p className={fieldHintClass}>
                    Nem todos os produtos foram carregados. Use o filtro.
                  </p>
                )}
                {visibleProducts.length === 0 ? (
                  <p className={fieldHintClass}>Nenhum produto encontrado.</p>
                ) : (
                  <ul className="m-0 flex max-h-64 list-none flex-col gap-1 overflow-y-auto p-0">
                    {visibleProducts.map((product) => (
                      <li key={product.id}>
                        <button
                          type="button"
                          className={buttonClass()}
                          onClick={() => chooseProduct(product.id)}
                        >
                          {product.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>
        )}

        {step === 'variant' && (
          <section aria-labelledby={`${filterId}-title`} className="flex flex-col gap-3">
            <h3 id={`${filterId}-title`} className={labelClass}>
              Variante
            </h3>
            {variants?.status === 'loading' && <p role="status">Carregando…</p>}
            {variants?.status === 'failed' && (
              <LoadFailure onRetry={() => productId && fetchVariants(productId)} />
            )}
            {variants?.status === 'ready' && (
              <>
                {variants.index.truncated && (
                  <p className={fieldHintClass}>Nem todas as variantes foram carregadas.</p>
                )}
                {sourceVariants.length === 0 ? (
                  <p className={fieldHintClass}>Este produto não tem outra variante.</p>
                ) : (
                  <ul className="m-0 flex max-h-64 list-none flex-col gap-1 overflow-y-auto p-0">
                    {sourceVariants.map((variant) => (
                      <li key={variant.id}>
                        <button
                          type="button"
                          className={buttonClass()}
                          onClick={() => chooseVariant(variant.id)}
                        >
                          <span className="font-mono">{variant.sku}</span>
                          {variant.options.length > 0 && (
                            <span className="ml-2 text-muted">
                              {formatVariantOptions(variant.options)}
                            </span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>
        )}

        {step === 'version' && (
          <section aria-labelledby={`${filterId}-title`} className="flex flex-col gap-3">
            <h3 id={`${filterId}-title`} className={labelClass}>
              Versão
            </h3>
            {versions?.status === 'loading' && <p role="status">Carregando…</p>}
            {versions?.status === 'failed' && (
              <LoadFailure onRetry={() => sourceVariantId && fetchVersions(sourceVariantId)} />
            )}
            {versions?.status === 'ready' && (
              <>
                {versions.index.truncated && (
                  <p className={fieldHintClass}>Nem todas as versões foram carregadas.</p>
                )}
                {versions.index.items.length === 0 ? (
                  <p className={fieldHintClass}>Esta variante não tem versão para copiar.</p>
                ) : (
                  <div
                    role="radiogroup"
                    aria-label="Versão de origem"
                    className="flex max-h-64 flex-col gap-1 overflow-y-auto"
                  >
                    {approvedFirst(versions.index.items).map((version) => (
                      <label key={version.id} className="flex items-center gap-2 text-sm">
                        <input
                          type="radio"
                          name="source-version"
                          value={version.id}
                          checked={sourceVersionId === version.id}
                          disabled={submitting}
                          onChange={() => {
                            setSourceVersionId(version.id)
                            setMessage(null)
                            setRetry(false)
                          }}
                        />
                        {versionLabel(version)}
                      </label>
                    ))}
                  </div>
                )}
                <div className={fieldClass}>
                  <label htmlFor={notesId} className={labelClass}>
                    Observação (opcional)
                  </label>
                  <textarea
                    id={notesId}
                    className={inputClass}
                    rows={3}
                    maxLength={NOTES_MAX}
                    value={notes}
                    readOnly={submitting}
                    aria-describedby={hintId}
                    onChange={(event) => {
                      setNotes(event.target.value)
                      setRetry(false)
                    }}
                  />
                  <p id={hintId} className={fieldHintClass}>
                    Até 1.000 caracteres.
                  </p>
                </div>
              </>
            )}
          </section>
        )}

        {message && (
          <p className={formErrorClass} role="alert">
            {message}
          </p>
        )}
        <div className={dialogActionsClass}>
          {step !== 'product' && (
            <button type="button" className={buttonClass()} disabled={submitting} onClick={back}>
              Voltar
            </button>
          )}
          <button
            type="button"
            className={buttonClass()}
            disabled={submitting}
            onClick={() => void requestClose()}
          >
            Cancelar
          </button>
          {step === 'version' && (
            <button
              type="submit"
              className={buttonClass({ variant: 'primary' })}
              disabled={submitting || !canManage || sourceVersionId === null}
            >
              {retry ? 'Tentar de novo' : 'Copiar para esta variante'}
            </button>
          )}
        </div>
      </form>
    </Dialog>
  )
}

function LoadFailure({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-2">
      <p className={formErrorClass} role="alert">
        {LOAD_ERROR}
      </p>
      <button type="button" className={buttonClass()} onClick={onRetry}>
        Tentar de novo
      </button>
    </div>
  )
}
