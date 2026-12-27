'use client'

import { Trash2 } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { useConfirmDiscard, useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { selectCanReadMaterials } from '../../materials/state/materialSelectors'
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
import { loadCostMaterialOptions, saveVariantCosts } from '../application/variantCostThunks'
import {
  addCostLine,
  draftFromCosts,
  isCostDraftDirty,
  removeCostLine,
  validateCostDraft,
  type CostMaterialOption,
  type VariantCostDraft,
  type VariantCostDraftErrors,
  type VariantCosts,
} from '../domain/variantCosts'
import { selectCanWriteProducts } from '../state/productSelectors'
import { TABLE_ACTION_BUTTON_CLASS } from './catalogStyles'
import {
  COST_MATERIALS_EMPTY,
  COST_MATERIALS_FAILED,
  COST_MATERIALS_NEED_READ,
  COST_MATERIALS_TRUNCATED,
  costFieldMessage,
  costSaveMessage,
  LOSS_HINT,
  MONEY_HINT,
  NO_MATERIALS,
} from './costMessages'
import { lineName, unitSymbol } from './variantCostFormat'

export interface VariantCostFormDialogProps {
  variantId: string
  costs: VariantCosts
  onClose: () => void
  /** Ficha salva; a página recarrega os custos calculados e avisa. */
  onSaved: () => void
  /** Resultado incerto: a página recarrega os custos para conferência. */
  onUncertain: () => void
  /** Material ou variante indisponível (`404`): a página relocaliza a variante. */
  onUnavailable: () => void
  returnFocusFallback?: () => HTMLElement | null
}

type MaterialOptions =
  | { status: 'loading' }
  | { status: 'ready'; items: CostMaterialOption[]; truncated: boolean }
  | { status: 'failed' }

/** Formulário "Editar ficha de custos": o `PUT` substitui a ficha inteira, na ordem das linhas. */
export function VariantCostFormDialog({
  variantId,
  costs,
  onClose,
  onSaved,
  onUncertain,
  onUnavailable,
  returnFocusFallback,
}: VariantCostFormDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const canWrite = useAppSelector(selectCanWriteProducts)
  const canReadMaterials = useAppSelector(selectCanReadMaterials)
  const baseline = useMemo(() => draftFromCosts(costs), [costs])
  const [draft, setDraft] = useState<VariantCostDraft>(baseline)
  const [errors, setErrors] = useState<VariantCostDraftErrors>({})
  const [message, setMessage] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [rejections, setRejections] = useState(0)
  const [options, setOptions] = useState<MaterialOptions>({ status: 'loading' })
  const [picked, setPicked] = useState('')
  const submittingRef = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)
  const laborRef = useRef<HTMLInputElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const prefix = useId()
  const id = (name: string) => `${prefix}-${name}`
  const dirty = isCostDraftDirty(draft, baseline)

  useUnsavedChanges(dirty)

  // Os materiais ativos só são consultados por quem pode lê-los.
  useEffect(() => {
    if (!canReadMaterials) return
    let active = true
    void dispatch(loadCostMaterialOptions()).then((result) => {
      if (!active) return
      if (loadCostMaterialOptions.fulfilled.match(result)) {
        setOptions({ status: 'ready', ...result.payload })
      } else if (!result.meta.discarded) {
        setOptions({ status: 'failed' })
      }
    })
    return () => {
      active = false
    }
  }, [canReadMaterials, dispatch])

  // Depois de uma recusa local, o foco vai ao primeiro campo inválido, na ordem do formulário.
  useEffect(() => {
    if (rejections === 0) return
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [rejections])

  useEffect(() => {
    if (message) (canWrite ? submitRef : cancelRef).current?.focus()
  }, [message, canWrite])

  async function requestClose() {
    if (submittingRef.current) return
    if (!dirty || (await confirmDiscard())) onClose()
  }

  function change(next: VariantCostDraft, cleared: (keyof VariantCostDraftErrors)[] = []) {
    setDraft(next)
    if (cleared.length === 0) return
    setErrors((current) => {
      const copy = { ...current }
      for (const key of cleared) delete copy[key]
      return copy
    })
  }

  function changeQuantity(materialId: string, quantityText: string) {
    setDraft((current) => ({
      ...current,
      lines: current.lines.map((line) =>
        line.materialId === materialId ? { ...line, quantityText } : line,
      ),
    }))
    setErrors((current) => {
      if (!current.lines?.[materialId]) return current
      const lines = { ...current.lines }
      delete lines[materialId]
      return { ...current, lines }
    })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canWrite) return
    const validation = validateCostDraft(draft)
    if (!validation.ok) {
      setErrors(validation.errors)
      setRejections((count) => count + 1)
      return
    }
    setErrors({})
    void send(validation.input)
  }

  async function send(input: Parameters<typeof saveVariantCosts>[0]['input']) {
    submittingRef.current = true
    setSubmitting(true)
    setMessage(null)
    const result = await dispatch(saveVariantCosts({ variantId, input }))
    submittingRef.current = false
    setSubmitting(false)
    if (saveVariantCosts.fulfilled.match(result)) {
      onSaved()
      return
    }
    if (result.meta.discarded || !result.payload) return
    const error = result.payload
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    const next = costSaveMessage(error)
    setMessage(next.text)
    if (error.kind === 'not_found') onUnavailable()
    else if (next.uncertain) onUncertain()
  }

  const present = new Set(draft.lines.map((line) => line.materialId))
  const available =
    options.status === 'ready' ? options.items.filter((item) => !present.has(item.id)) : []

  function include() {
    const material = available.find((item) => item.id === picked)
    if (!material) return
    change(addCostLine(draft, material))
    setPicked('')
  }

  const moneyField = (
    key: 'labor' | 'machine',
    label: string,
    textKey: 'laborText' | 'machineText',
    ref?: React.RefObject<HTMLInputElement | null>,
  ) => {
    const error = errors[key] ? costFieldMessage('money', errors[key]) : null
    return (
      <div className={fieldClass}>
        <label htmlFor={id(key)} className={labelClass}>
          {label}
        </label>
        <input
          ref={ref}
          id={id(key)}
          className={inputClass}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={draft[textKey]}
          readOnly={submitting}
          aria-invalid={error ? true : undefined}
          aria-describedby={[error ? id(`${key}-erro`) : null, id('dinheiro-ajuda')]
            .filter(Boolean)
            .join(' ')}
          onChange={(event) => change({ ...draft, [textKey]: event.target.value }, [key])}
        />
        {error && (
          <p id={id(`${key}-erro`)} className={fieldErrorClass}>
            {error}
          </p>
        )}
      </div>
    )
  }

  const lossError = errors.loss ? costFieldMessage('loss', errors.loss) : null

  return (
    <Dialog
      title="Editar ficha de custos"
      description="A ficha inteira é substituída ao salvar. O custo e a margem são calculados pelo servidor."
      onRequestClose={() => void requestClose()}
      initialFocusRef={laborRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        ref={formRef}
        className="flex flex-col gap-4"
        onSubmit={handleSubmit}
        aria-busy={submitting}
        noValidate
      >
        <fieldset className="flex flex-col gap-3" disabled={submitting}>
          <legend className={labelClass}>Materiais (quantidade por peça, na unidade-base)</legend>
          {draft.lines.length === 0 && <p className={fieldHintClass}>{NO_MATERIALS}</p>}
          {draft.lines.map((line) => {
            const name = lineName(line)
            const symbol = unitSymbol(line.baseUnit)
            const code = errors.lines?.[line.materialId]
            const error = code ? costFieldMessage('quantity', code) : null
            const inputId = id(`qtd-${line.materialId}`)
            return (
              <div key={line.materialId} className="flex flex-wrap items-end gap-2">
                <div className={`${fieldClass} min-w-0 flex-1`}>
                  <label htmlFor={inputId} className={labelClass}>
                    Quantidade de {name}
                    {symbol ? ` (${symbol})` : ''}
                  </label>
                  <input
                    id={inputId}
                    className={inputClass}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={line.quantityText}
                    readOnly={submitting}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${inputId}-erro` : undefined}
                    onChange={(event) => changeQuantity(line.materialId, event.target.value)}
                  />
                  {error && (
                    <p id={`${inputId}-erro`} className={fieldErrorClass}>
                      {error}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  className={TABLE_ACTION_BUTTON_CLASS}
                  aria-label={`Remover ${name}`}
                  onClick={() => change(removeCostLine(draft, line.materialId))}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            )
          })}
          <MaterialPicker
            canReadMaterials={canReadMaterials}
            options={options}
            available={available}
            picked={picked}
            pickerId={id('incluir')}
            onPick={setPicked}
            onInclude={include}
          />
        </fieldset>

        {moneyField('labor', 'Mão de obra (R$ por peça)', 'laborText', laborRef)}
        {moneyField('machine', 'Máquina (R$ por peça)', 'machineText')}
        <p id={id('dinheiro-ajuda')} className={fieldHintClass}>
          {MONEY_HINT}
        </p>

        <div className={fieldClass}>
          <label htmlFor={id('perda')} className={labelClass}>
            Perda (%)
          </label>
          <input
            id={id('perda')}
            className={inputClass}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={draft.lossText}
            readOnly={submitting}
            aria-invalid={lossError ? true : undefined}
            aria-describedby={[lossError ? id('perda-erro') : null, id('perda-ajuda')]
              .filter(Boolean)
              .join(' ')}
            onChange={(event) => change({ ...draft, lossText: event.target.value }, ['loss'])}
          />
          {lossError && (
            <p id={id('perda-erro')} className={fieldErrorClass}>
              {lossError}
            </p>
          )}
          <p id={id('perda-ajuda')} className={fieldHintClass}>
            {LOSS_HINT}
          </p>
        </div>

        {message && (
          <p className={formErrorClass} role="alert">
            {message}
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
            disabled={submitting || !canWrite}
          >
            Salvar
          </button>
        </div>
      </form>
    </Dialog>
  )
}

function MaterialPicker({
  canReadMaterials,
  options,
  available,
  picked,
  pickerId,
  onPick,
  onInclude,
}: {
  canReadMaterials: boolean
  options: MaterialOptions
  available: CostMaterialOption[]
  picked: string
  pickerId: string
  onPick: (id: string) => void
  onInclude: () => void
}) {
  if (!canReadMaterials) return <p className={fieldHintClass}>{COST_MATERIALS_NEED_READ}</p>
  if (options.status === 'failed') return <p className={fieldErrorClass}>{COST_MATERIALS_FAILED}</p>
  if (options.status !== 'ready') {
    return (
      <p className={fieldHintClass} aria-busy="true">
        Carregando materiais…
      </p>
    )
  }
  if (available.length === 0) return <p className={fieldHintClass}>{COST_MATERIALS_EMPTY}</p>
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className={`${fieldClass} min-w-0 flex-1`}>
        <label htmlFor={pickerId} className={labelClass}>
          Material a incluir
        </label>
        <select
          id={pickerId}
          className={inputClass}
          value={picked}
          onChange={(event) => onPick(event.target.value)}
        >
          <option value="">Selecione…</option>
          {available.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} ({unitSymbol(item.baseUnit)})
            </option>
          ))}
        </select>
        {options.truncated && <p className={fieldHintClass}>{COST_MATERIALS_TRUNCATED}</p>}
      </div>
      <button type="button" className={buttonClass()} disabled={picked === ''} onClick={onInclude}>
        Incluir
      </button>
    </div>
  )
}
