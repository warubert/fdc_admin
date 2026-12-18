'use client'

import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import type { CatalogError } from '../../catalog/domain/category'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { useConfirmDiscard, useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { movementTypeLabel } from '../../inventory/domain/stockFormat'
import { STOCK_WARNING_CLASS } from '../../inventory/ui/stockStyles'
import {
  conversionRows,
  describeConversion,
  type Conversion,
} from '../../materials/domain/conversion'
import type { Material } from '../../materials/domain/material'
import { parseMaterialQuantityInput } from '../../materials/domain/materialQuantity'
import { UNIT_LABELS, UNIT_SYMBOLS, type UnitCode } from '../../materials/domain/unit'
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
import { issueIdempotencyKey } from '../../inventory/application/stockThunks'
import { recordMaterialMovement } from '../application/materialStockThunks'
import { nextMaterialIntent, type MaterialMovementIntent } from '../domain/materialIntent'
import {
  acceptsUnitCost,
  initialMaterialMovementDraft,
  NOTE_MAX_LENGTH,
  projectedBalance,
  validateMaterialMovementDraft,
  type MaterialDraftErrors,
  type MaterialMovementDraft,
} from '../domain/materialMovementDraft'
import { MANUAL_REASONS, MOVEMENT_TYPES, type MaterialBalance } from '../domain/materialStock'
import { formatMaterialQuantity, materialReasonLabel } from '../domain/materialStockFormat'
import {
  selectCanAdjustMaterialStock,
  selectCanSendMaterialUnitCost,
} from '../state/materialStockSelectors'
import {
  materialFieldMessage,
  materialSaveMessage,
  PROJECTED_NEGATIVE,
  PROJECTED_OTHER_UNIT,
  QUANTITY_HINTS,
  UNIT_COST_HINT,
  type MaterialMovementMessage,
} from './materialStockMessages'

export interface MaterialMovementDialogProps {
  material: Material
  /** Conversões habilitadas do material (a unidade-base entra sempre). */
  conversions: readonly Conversion[]
  /** Saldo atual na unidade-base (só orientação: o servidor decide). */
  balance: MaterialBalance
  onClose: () => void
  /** Movimento confirmado pelo servidor; a página atualiza o histórico e avisa. */
  onRecorded: () => void
  /** Resultado incerto: a página recarrega saldo, histórico e disponibilidade. */
  onUncertain: () => void
  /** O material não existe mais (`404`): a página fecha o diálogo, avisa e reconsulta. */
  onUnavailable: (message: string) => void
  /** O servidor recusou os dados (`422`): a página reconsulta o material (conversões, estado). */
  onRefused: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Diálogo "Registrar movimento": valida, normaliza e envia com a chave da intenção. */
export function MaterialMovementDialog({
  material,
  conversions,
  balance,
  onClose,
  onRecorded,
  onUncertain,
  onUnavailable,
  onRefused,
  returnFocusFallback,
}: MaterialMovementDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const canAdjust = useAppSelector(selectCanAdjustMaterialStock)
  const canSendUnitCost = useAppSelector(selectCanSendMaterialUnitCost)
  const initial = useMemo(
    () => initialMaterialMovementDraft(material.baseUnit),
    [material.baseUnit],
  )
  const [draft, setDraft] = useState<MaterialMovementDraft>(initial)
  const [errors, setErrors] = useState<MaterialDraftErrors>({})
  const [message, setMessage] = useState<MaterialMovementMessage | null>(null)
  const [submitting, setSubmitting] = useState(false)
  // Incrementado a cada validação recusada; o foco vai ao primeiro campo inválido após o render.
  const [rejections, setRejections] = useState(0)
  const submittingRef = useRef(false)
  // Intenção corrente: a chave nasce uma vez e só é reutilizada com o mesmo pedido normalizado.
  const intentRef = useRef<MaterialMovementIntent | null>(null)
  const typeRef = useRef<HTMLInputElement>(null)
  const unitRef = useRef<HTMLSelectElement>(null)
  const quantityRef = useRef<HTMLInputElement>(null)
  const reasonRef = useRef<HTMLSelectElement>(null)
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const unitCostRef = useRef<HTMLInputElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const prefix = useId()
  const id = (name: string) => `${prefix}-${name}`
  const rows = useMemo(
    () => conversionRows(conversions, material.baseUnit),
    [conversions, material.baseUnit],
  )
  const unitOptions = useMemo(() => rows.map((row) => row.unitCode), [rows])
  const dirty = (Object.keys(initial) as (keyof MaterialMovementDraft)[]).some(
    (key) => draft[key] !== initial[key],
  )

  useUnsavedChanges(dirty)

  useEffect(() => {
    if (rejections === 0) return
    const target = errors.quantity
      ? quantityRef
      : errors.unitCode
        ? unitRef
        : errors.reason
          ? reasonRef
          : errors.note
            ? noteRef
            : unitCostRef
    target.current?.focus()
    // Só reage a uma nova recusa, não a cada alteração dos erros.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rejections])

  useEffect(() => {
    if (!message) return
    ;(canAdjust ? submitRef : cancelRef).current?.focus()
  }, [message, canAdjust])

  async function requestClose() {
    if (!dirty || (await confirmDiscard())) onClose()
  }

  function update(
    change: Partial<MaterialMovementDraft>,
    cleared: (keyof MaterialDraftErrors)[] = [],
  ) {
    setDraft((current) => ({ ...current, ...change }))
    if (cleared.length > 0) {
      setErrors((current) => {
        const next = { ...current }
        for (const key of cleared) delete next[key]
        return next
      })
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canAdjust) return
    const validation = validateMaterialMovementDraft(draft, { unitOptions, canSendUnitCost })
    if (!validation.ok) {
      setErrors(validation.errors)
      setRejections((count) => count + 1)
      return
    }
    setErrors({})
    const intent = nextMaterialIntent(intentRef.current, validation.request, () =>
      dispatch(issueIdempotencyKey()),
    )
    intentRef.current = intent
    void send(intent)
  }

  async function send(intent: MaterialMovementIntent) {
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    const result = await dispatch(
      recordMaterialMovement({
        materialId: material.id,
        request: intent.request,
        idempotencyKey: intent.key,
      }),
    )
    submittingRef.current = false
    setSubmitting(false)
    if (recordMaterialMovement.fulfilled.match(result)) {
      intentRef.current = null
      onRecorded()
      return
    }
    if (!result.meta.discarded) handleFailure(result.payload ?? { kind: 'unexpected' })
  }

  function handleFailure(error: CatalogError) {
    // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    const next = materialSaveMessage(error)
    if (error.kind === 'not_found') {
      onUnavailable(next.text)
      return
    }
    setMessage(next)
    if (error.kind === 'validation') onRefused()
    // Resultado incerto: confere saldo, histórico e disponibilidade, sem reenviar sozinho.
    if (next.uncertain) onUncertain()
  }

  const quantity = parseMaterialQuantityInput(draft.quantityText, {
    sign: draft.type === 'adjustment' ? 'signed' : 'positive',
  })
  const preview =
    draft.type === 'adjustment' && quantity.ok
      ? projectedBalance(
          balance.quantity,
          { type: 'adjustment', unitCode: draft.unitCode, quantity: quantity.quantity },
          material.baseUnit,
        )
      : null
  const previewOtherUnit =
    draft.type === 'adjustment' && quantity.ok && draft.unitCode !== material.baseUnit
  const showUnitCost =
    canSendUnitCost &&
    (draft.type === 'inbound' ||
      (draft.type === 'adjustment' &&
        quantity.ok &&
        acceptsUnitCost('adjustment', quantity.quantity)))
  const noteLabel =
    draft.reason === 'other' ? 'Observação (obrigatória para Outro)' : 'Observação (opcional)'
  const quantityHint = draft.type === 'adjustment' ? QUANTITY_HINTS.signed : QUANTITY_HINTS.positive

  const fieldError = <K extends keyof MaterialDraftErrors>(field: K) => {
    const error = errors[field]
    return error ? materialFieldMessage(field, error as NonNullable<MaterialDraftErrors[K]>) : null
  }
  const quantityError = fieldError('quantity')
  const unitError = fieldError('unitCode')
  const reasonError = fieldError('reason')
  const noteError = fieldError('note')
  const unitCostError = fieldError('unitCost')
  const describedBy = (field: string, error: string | null, hint?: string) =>
    [error ? id(`${field}-erro`) : null, hint].filter(Boolean).join(' ') || undefined

  const unitLabel = (code: UnitCode) => {
    const row = rows.find((item) => item.unitCode === code)
    if (!row) return UNIT_LABELS[code]
    return code === material.baseUnit
      ? `${UNIT_LABELS[code]} — unidade-base`
      : `${UNIT_LABELS[code]} — ${describeConversion(row)}`
  }

  return (
    <Dialog
      title="Registrar movimento"
      description={`${material.name} · Saldo atual: ${formatMaterialQuantity(balance.quantity, balance.unit)}`}
      onRequestClose={() => void requestClose()}
      initialFocusRef={typeRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        className="flex flex-col gap-3.5"
        onSubmit={handleSubmit}
        aria-busy={submitting}
        noValidate
      >
        <fieldset className="flex flex-col gap-1.5" disabled={submitting}>
          <legend className={labelClass}>Tipo</legend>
          <div className="flex flex-wrap gap-4">
            {MOVEMENT_TYPES.map((type) => (
              <label key={type} className="flex items-center gap-2 text-sm">
                <input
                  ref={type === 'inbound' ? typeRef : undefined}
                  type="radio"
                  name={id('tipo')}
                  value={type}
                  checked={draft.type === type}
                  onChange={() => update({ type }, ['quantity'])}
                />
                {movementTypeLabel(type)}
              </label>
            ))}
          </div>
        </fieldset>

        <div className={fieldClass}>
          <label htmlFor={id('unidade')} className={labelClass}>
            Unidade
          </label>
          <select
            ref={unitRef}
            id={id('unidade')}
            className={inputClass}
            value={draft.unitCode}
            disabled={submitting}
            aria-invalid={unitError ? true : undefined}
            aria-describedby={describedBy('unidade', unitError)}
            onChange={(event) => update({ unitCode: event.target.value as UnitCode }, ['unitCode'])}
          >
            {unitOptions.map((code) => (
              <option key={code} value={code}>
                {unitLabel(code)}
              </option>
            ))}
          </select>
          {unitError && (
            <p id={id('unidade-erro')} className={fieldErrorClass}>
              {unitError}
            </p>
          )}
        </div>

        <div className={fieldClass}>
          <label htmlFor={id('quantidade')} className={labelClass}>
            Quantidade
          </label>
          <input
            ref={quantityRef}
            id={id('quantidade')}
            className={inputClass}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={draft.quantityText}
            readOnly={submitting}
            aria-invalid={quantityError ? true : undefined}
            aria-describedby={describedBy('quantidade', quantityError, id('quantidade-ajuda'))}
            onChange={(event) => update({ quantityText: event.target.value }, ['quantity'])}
          />
          {quantityError && (
            <p id={id('quantidade-erro')} className={fieldErrorClass}>
              {quantityError}
            </p>
          )}
          <p id={id('quantidade-ajuda')} className={fieldHintClass}>
            {quantityHint}
          </p>
          {preview !== null && (
            <p className={fieldHintClass}>
              Saldo previsto: {formatMaterialQuantity(preview, material.baseUnit)}
              {preview.startsWith('-') && (
                <span className={STOCK_WARNING_CLASS}> {PROJECTED_NEGATIVE}</span>
              )}
            </p>
          )}
          {previewOtherUnit && <p className={fieldHintClass}>{PROJECTED_OTHER_UNIT}</p>}
        </div>

        <div className={fieldClass}>
          <label htmlFor={id('motivo')} className={labelClass}>
            Motivo
          </label>
          <select
            ref={reasonRef}
            id={id('motivo')}
            className={inputClass}
            value={draft.reason}
            disabled={submitting}
            aria-invalid={reasonError ? true : undefined}
            aria-describedby={describedBy('motivo', reasonError)}
            onChange={(event) =>
              update({ reason: event.target.value as MaterialMovementDraft['reason'] }, [
                'reason',
                'note',
              ])
            }
          >
            <option value="">Selecione…</option>
            {MANUAL_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {materialReasonLabel(reason)}
              </option>
            ))}
          </select>
          {reasonError && (
            <p id={id('motivo-erro')} className={fieldErrorClass}>
              {reasonError}
            </p>
          )}
        </div>

        <div className={fieldClass}>
          <label htmlFor={id('observacao')} className={labelClass}>
            {noteLabel}
          </label>
          <textarea
            ref={noteRef}
            id={id('observacao')}
            className={inputClass}
            rows={3}
            value={draft.note}
            readOnly={submitting}
            aria-invalid={noteError ? true : undefined}
            aria-describedby={describedBy('observacao', noteError, id('observacao-contador'))}
            onChange={(event) => update({ note: event.target.value }, ['note'])}
          />
          {noteError && (
            <p id={id('observacao-erro')} className={fieldErrorClass}>
              {noteError}
            </p>
          )}
          <p id={id('observacao-contador')} className={fieldHintClass}>
            {draft.note.length}/{NOTE_MAX_LENGTH}
          </p>
        </div>

        {showUnitCost && (
          <div className={fieldClass}>
            <label htmlFor={id('custo')} className={labelClass}>
              Custo unitário (R$ por {UNIT_SYMBOLS[draft.unitCode]})
            </label>
            <input
              ref={unitCostRef}
              id={id('custo')}
              className={inputClass}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={draft.unitCostText}
              readOnly={submitting}
              aria-invalid={unitCostError ? true : undefined}
              aria-describedby={describedBy('custo', unitCostError, id('custo-ajuda'))}
              onChange={(event) => update({ unitCostText: event.target.value }, ['unitCost'])}
            />
            {unitCostError && (
              <p id={id('custo-erro')} className={fieldErrorClass}>
                {unitCostError}
              </p>
            )}
            <p id={id('custo-ajuda')} className={fieldHintClass}>
              {UNIT_COST_HINT}
            </p>
          </div>
        )}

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
            disabled={submitting}
            onClick={() => void requestClose()}
          >
            Cancelar
          </button>
          <button
            ref={submitRef}
            type="submit"
            className={buttonClass({ variant: 'primary' })}
            disabled={submitting || !canAdjust}
          >
            Registrar
          </button>
        </div>
      </form>
    </Dialog>
  )
}
