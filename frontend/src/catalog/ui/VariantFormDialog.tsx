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
import { createVariant, updateVariant } from '../application/variantThunks'
import type { CatalogError } from '../domain/category'
import {
  draftFromVariant,
  hasDraftErrors,
  isColorOption,
  isVariantDraftDirty,
  toneOf,
  toVariantInput,
  validateVariantDraft,
  type OptionRow,
  type Variant,
  type VariantDraft,
  type VariantDraftErrors,
  VARIANT_NAME_MAX_LENGTH,
} from '../domain/variant'
import { selectCanWriteProducts } from '../state/productSelectors'
import { selectOptionColors, selectOptionNameSuggestions } from '../state/variantSelectors'
import { PRICE_INPUT_ERRORS } from './priceMessages'
import { TonePicker } from './TonePicker'
import { variantErrorMessage, type VariantMessage } from './variantMessages'

const NAME_ERRORS = {
  required: 'Informe o nome.',
  too_long: `Use no máximo ${VARIANT_NAME_MAX_LENGTH} caracteres.`,
} as const
const SKU_HINT = 'Obrigatório. Será salvo em maiúsculas.'
const PRICE_HINT_VARIANT =
  'Opcional. Em branco, a variante usa o preço do produto. Use vírgula para os centavos. Ex.: 129,90'
const OPTIONS_HINT = 'Opcional. Ex.: Tamanho = M, Cor = Azul. Deixe sem opções para um item único.'
const SKU_REQUIRED = 'Informe o SKU.'
const ROW_ERRORS = {
  required: 'Informe o nome da opção.',
  duplicate: 'Nome de opção repetido.',
  value: 'Informe o valor da opção.',
} as const

const NO_ERRORS: VariantDraftErrors = { rows: {} }
const EMPTY_DRAFT: VariantDraft = { name: '', sku: '', options: [], price: '' }

let rowSequence = 0
/** Chave estável de cada linha de opção; só identifica a linha na interface. */
const newRowId = () => `opcao-${++rowSequence}`

export type VariantSaved = 'created' | 'updated'

type ModeProps =
  | { mode: 'create' }
  | {
      mode: 'edit'
      variant: Variant
      /** Variante ou produto não existem mais (`404`): a página fecha o formulário e avisa. */
      onUnavailable: (message: string) => void
    }

export type VariantFormDialogProps = ModeProps & {
  productId: string
  onClose: () => void
  onSaved: (saved: VariantSaved) => void
  /** Produto ou variante podem ter mudado: recarregar para conferência. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Formulário de variante em diálogo; envia sempre o conjunto completo de opções (FR-014). */
export function VariantFormDialog(props: VariantFormDialogProps) {
  const { productId, onClose, onSaved, onRefresh, returnFocusFallback } = props
  const editing = props.mode === 'edit' ? props.variant : null
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const [baseline] = useState<VariantDraft>(() =>
    editing ? draftFromVariant(editing, newRowId) : EMPTY_DRAFT,
  )
  const [draft, setDraft] = useState<VariantDraft>(baseline)
  const [errors, setErrors] = useState<VariantDraftErrors>(NO_ERRORS)
  const [message, setMessage] = useState<VariantMessage | null>(null)
  const [submitting, setSubmitting] = useState(false)
  // Incrementado a cada validação recusada; o foco vai ao primeiro campo inválido após o render.
  const [rejections, setRejections] = useState(0)
  const submittingRef = useRef(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const skuRef = useRef<HTMLInputElement>(null)
  const priceRef = useRef<HTMLInputElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const canWrite = useAppSelector(selectCanWriteProducts)
  const suggestions = useAppSelector(selectOptionNameSuggestions)
  const knownTones = useAppSelector(selectOptionColors)
  const prefix = useId()
  const ids = {
    name: `${prefix}-nome`,
    nameError: `${prefix}-nome-erro`,
    price: `${prefix}-preco`,
    priceHint: `${prefix}-preco-ajuda`,
    priceError: `${prefix}-preco-erro`,
    sku: `${prefix}-sku`,
    skuHint: `${prefix}-sku-ajuda`,
    skuError: `${prefix}-sku-erro`,
    optionsHint: `${prefix}-opcoes-ajuda`,
    optionsError: `${prefix}-opcoes-erro`,
    suggestions: `${prefix}-sugestoes`,
  }

  // Após uma recusa do servidor, o foco vai ao campo com erro ou volta ao botão de envio.
  useEffect(() => {
    if (!message) return
    const target = !canWrite
      ? cancelRef.current
      : message.field === 'sku'
        ? skuRef.current
        : message.field === 'price'
          ? priceRef.current
          : message.field === 'name'
            ? nameRef.current
            : submitRef.current
    target?.focus()
  }, [message, canWrite])

  useEffect(() => {
    if (rejections === 0) return
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [rejections])

  useUnsavedChanges(isVariantDraftDirty(draft, baseline))

  function updateRow(rowId: string, patch: Partial<OptionRow>) {
    setDraft((current) => ({
      ...current,
      options: current.options.map((row) => (row.rowId === rowId ? { ...row, ...patch } : row)),
    }))
  }

  function addRow() {
    setDraft((current) => ({
      ...current,
      options: [...current.options, { rowId: newRowId(), name: '', value: '' }],
    }))
  }

  function removeRow(rowId: string) {
    setDraft((current) => ({
      ...current,
      options: current.options.filter((row) => row.rowId !== rowId),
    }))
  }

  async function requestClose() {
    if (await confirmDiscard()) onClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canWrite) return
    const found = validateVariantDraft(draft)
    setErrors(found)
    if (hasDraftErrors(found)) {
      setRejections((count) => count + 1)
      return
    }
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    const failure = await save()
    submittingRef.current = false
    setSubmitting(false)
    if (failure) handleFailure(failure)
  }

  /** `null` quando salvou (ou a resposta foi descartada pela troca de loja). */
  async function save(): Promise<CatalogError | null> {
    const input = toVariantInput(draft)
    if (editing) {
      const result = await dispatch(updateVariant({ productId, variantId: editing.id, input }))
      if (updateVariant.fulfilled.match(result)) {
        onSaved('updated')
        return null
      }
      return result.meta.discarded ? null : (result.payload ?? null)
    }
    const result = await dispatch(createVariant({ productId, input }))
    if (createVariant.fulfilled.match(result)) {
      onSaved('created')
      return null
    }
    return result.meta.discarded ? null : (result.payload ?? null)
  }

  function handleFailure(error: CatalogError) {
    // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    const next = variantErrorMessage(editing ? 'update' : 'create', error)
    if (error.kind === 'not_found' && props.mode === 'edit') {
      props.onUnavailable(next.text)
      return
    }
    setMessage(next)
    if (next.uncertain || error.kind === 'not_found') onRefresh()
  }

  const skuMessage = message?.field === 'sku' ? message : null
  const priceMessage = message?.field === 'price' ? message : null
  const nameError = errors.name ? NAME_ERRORS[errors.name] : null
  const priceError = errors.price ? PRICE_INPUT_ERRORS[errors.price] : (priceMessage?.text ?? null)
  const optionsMessage = message?.field === 'options' ? message : null
  const generalMessage = message?.field === 'general' ? message : null
  const skuInvalid = errors.sku !== undefined || skuMessage !== null

  const describedBy = (...items: (string | false | null | undefined)[]) =>
    items.filter(Boolean).join(' ') || undefined

  return (
    <Dialog
      title={editing ? 'Editar variante' : 'Nova variante'}
      onRequestClose={() => void requestClose()}
      initialFocusRef={nameRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        ref={formRef}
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
            aria-describedby={describedBy(nameError && ids.nameError)}
            onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
          />
          {nameError && (
            <p id={ids.nameError} className={fieldErrorClass}>
              {nameError}
            </p>
          )}
        </div>
        <div className={fieldClass}>
          <label htmlFor={ids.sku} className={labelClass}>
            SKU
          </label>
          <input
            ref={skuRef}
            id={ids.sku}
            className={inputClass}
            type="text"
            autoComplete="off"
            value={draft.sku}
            aria-invalid={skuInvalid ? true : undefined}
            aria-describedby={describedBy(skuInvalid && ids.skuError, ids.skuHint)}
            onChange={(event) => setDraft((current) => ({ ...current, sku: event.target.value }))}
          />
          {skuInvalid && (
            <p id={ids.skuError} className={fieldErrorClass}>
              {skuMessage ? skuMessage.text : SKU_REQUIRED}
            </p>
          )}
          <p id={ids.skuHint} className={fieldHintClass}>
            {SKU_HINT}
          </p>
        </div>
        <div className={fieldClass}>
          <label htmlFor={ids.price} className={labelClass}>
            Preço próprio (R$)
          </label>
          <input
            ref={priceRef}
            id={ids.price}
            className={inputClass}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={draft.price}
            aria-invalid={priceError ? true : undefined}
            aria-describedby={describedBy(priceError && ids.priceError, ids.priceHint)}
            onChange={(event) => setDraft((current) => ({ ...current, price: event.target.value }))}
          />
          {priceError && (
            <p id={ids.priceError} className={fieldErrorClass}>
              {priceError}
            </p>
          )}
          <p id={ids.priceHint} className={fieldHintClass}>
            {PRICE_HINT_VARIANT}
          </p>
        </div>
        <fieldset
          className="flex min-w-0 flex-col gap-3"
          aria-describedby={describedBy(optionsMessage && ids.optionsError, ids.optionsHint)}
        >
          <legend className={labelClass}>Opções</legend>
          <p id={ids.optionsHint} className={fieldHintClass}>
            {OPTIONS_HINT}
          </p>
          {draft.options.map((row, index) => {
            const n = index + 1
            const rowErrors = errors.rows[row.rowId]
            const nameId = `${prefix}-${row.rowId}-nome`
            const valueId = `${prefix}-${row.rowId}-valor`
            const nameError =
              rowErrors?.name === 'duplicate'
                ? ROW_ERRORS.duplicate
                : rowErrors?.name === 'required'
                  ? ROW_ERRORS.required
                  : null
            const valueError = rowErrors?.value ? ROW_ERRORS.value : null
            return (
              <div key={row.rowId} className="flex flex-wrap items-end gap-2">
                <div className={`${fieldClass} min-w-32 flex-1`}>
                  <label htmlFor={nameId} className={labelClass}>
                    Nome da opção {n}
                  </label>
                  <input
                    id={nameId}
                    className={inputClass}
                    type="text"
                    autoComplete="off"
                    list={ids.suggestions}
                    value={row.name}
                    aria-invalid={nameError ? true : undefined}
                    aria-describedby={nameError ? `${nameId}-erro` : undefined}
                    onChange={(event) => updateRow(row.rowId, { name: event.target.value })}
                  />
                  {nameError && (
                    <p id={`${nameId}-erro`} className={fieldErrorClass}>
                      {nameError}
                    </p>
                  )}
                </div>
                <div className={`${fieldClass} min-w-32 flex-1`}>
                  <label htmlFor={valueId} className={labelClass}>
                    Valor da opção {n}
                  </label>
                  <input
                    id={valueId}
                    className={inputClass}
                    type="text"
                    autoComplete="off"
                    value={row.value}
                    aria-invalid={valueError ? true : undefined}
                    aria-describedby={valueError ? `${valueId}-erro` : undefined}
                    onChange={(event) => updateRow(row.rowId, { value: event.target.value })}
                  />
                  {valueError && (
                    <p id={`${valueId}-erro`} className={fieldErrorClass}>
                      {valueError}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  className={buttonClass({ variant: 'ghost', size: 'sm' })}
                  aria-label={`Remover opção ${n}`}
                  onClick={() => removeRow(row.rowId)}
                >
                  Remover
                </button>
                {isColorOption(row.name) && (
                  <TonePicker
                    legend={`Tom da opção ${n}`}
                    tone={toneOf(row, knownTones)}
                    onChange={(color) => updateRow(row.rowId, { color })}
                  />
                )}
              </div>
            )
          })}
          <datalist id={ids.suggestions}>
            {suggestions.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          {optionsMessage && (
            <p id={ids.optionsError} className={fieldErrorClass}>
              {optionsMessage.text}
            </p>
          )}
          <div>
            <button type="button" className={buttonClass({ size: 'sm' })} onClick={addRow}>
              Adicionar opção
            </button>
          </div>
        </fieldset>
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
            {editing ? 'Salvar alterações' : 'Criar variante'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
