'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useConfirmDiscard, useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { loadMaterialUnits } from '../../engineering/application/referenceThunks'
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
import { useAppDispatch } from '../../store/hooks'
import { issueValuationIdempotencyKey, openItemValuation } from '../application/valuationThunks'
import type { ValuationEntry, ValuationItemKind } from '../domain/valuation'
import { formatItemQuantity } from '../domain/valuationFormat'
import {
  validateOpeningValuation,
  type OpeningValuationDraft,
  type OpeningValuationErrors,
} from '../domain/valuationDraft'
import { nextValuationIntent, type ValuationIntent } from '../domain/valuationIntent'
import type { OpeningValuationRequest } from '../domain/valuation'
import { openingFieldMessage, RETRY } from './valuationMessages'
import { useValuationWrite } from './useValuationWrite'

const UNITS_FAILED = 'Não foi possível carregar as unidades do material.'
const UNITS_LOADING = 'Carregando unidades…'
const COST_HINT = 'Até seis casas decimais. Ex.: 12,345678'

export interface OpeningValuationDialogProps {
  itemKind: ValuationItemKind
  itemId: string
  /** Unidade-base do item (`unit` da valorização). */
  baseUnit: string
  /** Quantidade em estoque (na unidade-base), só para o texto de apoio. */
  quantity: string
  onClose: () => void
  /** Escrita confirmada pelo servidor (`201` ou repetição `200`). */
  onDone: (entry: ValuationEntry) => void
  /** Resultado incerto: a página confere a valorização sem fechar o diálogo. */
  onUncertain: () => void
  returnFocusFallback?: () => HTMLElement | null
}

type UnitsState =
  { status: 'loading' } | { status: 'failed' } | { status: 'ready'; units: UnitCode[] }

/** Diálogo "Valorizar saldo": custo unitário (e unidade, no material) com a chave da intenção. */
export function OpeningValuationDialog({
  itemKind,
  itemId,
  baseUnit,
  quantity,
  onClose,
  onDone,
  onUncertain,
  returnFocusFallback,
}: OpeningValuationDialogProps) {
  const dispatch = useAppDispatch()
  const confirmDiscard = useConfirmDiscard()
  const { submitting, failure, run } = useValuationWrite('opening')
  const isMaterial = itemKind === 'material'
  const [draft, setDraft] = useState<OpeningValuationDraft>({ unitCost: '', unitCode: baseUnit })
  const [errors, setErrors] = useState<OpeningValuationErrors>({})
  const [rejections, setRejections] = useState(0)
  const [units, setUnits] = useState<UnitsState>(
    isMaterial ? { status: 'loading' } : { status: 'ready', units: [] },
  )
  const [unitReloads, setUnitReloads] = useState(0)
  // Intenção corrente: a chave nasce uma vez e só é reutilizada com o mesmo pedido normalizado.
  const intentRef = useRef<ValuationIntent<OpeningValuationRequest> | null>(null)
  const costRef = useRef<HTMLInputElement>(null)
  const unitRef = useRef<HTMLSelectElement>(null)
  const prefix = useId()
  const id = (name: string) => `${prefix}-${name}`
  const dirty = draft.unitCost !== '' || draft.unitCode !== baseUnit

  useUnsavedChanges(dirty)

  // Unidades habilitadas do material (a base e as conversões), consultadas ao abrir.
  useEffect(() => {
    if (!isMaterial) return
    let current = true
    void dispatch(loadMaterialUnits({ materialId: itemId })).then((result) => {
      if (!current) return
      if (loadMaterialUnits.fulfilled.match(result)) {
        setUnits({ status: 'ready', units: result.payload })
      } else if (!result.meta.discarded) {
        setUnits({ status: 'failed' })
      }
    })
    return () => {
      current = false
    }
  }, [dispatch, isMaterial, itemId, unitReloads])

  useEffect(() => {
    if (rejections === 0) return
    ;(errors.unitCost ? costRef : unitRef).current?.focus()
    // Só reage a uma nova recusa, não a cada alteração dos erros.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rejections])

  async function requestClose() {
    if (!dirty || (await confirmDiscard())) onClose()
  }

  function update(
    change: Partial<OpeningValuationDraft>,
    cleared: (keyof OpeningValuationErrors)[],
  ) {
    setDraft((current) => ({ ...current, ...change }))
    setErrors((current) => {
      const next = { ...current }
      for (const key of cleared) delete next[key]
      return next
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting || (isMaterial && units.status !== 'ready')) return
    const validation = validateOpeningValuation(draft, {
      baseUnit,
      unitOptions: isMaterial && units.status === 'ready' ? units.units : undefined,
    })
    if (!validation.ok) {
      setErrors(validation.errors)
      setRejections((count) => count + 1)
      return
    }
    setErrors({})
    const intent = nextValuationIntent(intentRef.current, validation.request, () =>
      dispatch(issueValuationIdempotencyKey()),
    )
    intentRef.current = intent
    const outcome = await run<ValuationEntry>(() =>
      dispatch(
        openItemValuation({
          kind: itemKind,
          itemId,
          idempotencyKey: intent.key,
          request: intent.request,
        }),
      ),
    )
    if (outcome === null) return
    if (outcome.kind === 'done') {
      intentRef.current = null
      onDone(outcome.value)
    } else if (outcome.kind === 'failed') {
      // Resultado incerto: confere a valorização, sem reenviar sozinho.
      if (isUncertainKind(outcome.error.kind)) onUncertain()
    }
  }

  const unitCode = draft.unitCode ?? baseUnit
  const unitSymbol =
    itemKind === 'variant'
      ? 'unidade'
      : UNIT_SYMBOLS[(unitCode as UnitCode) in UNIT_SYMBOLS ? (unitCode as UnitCode) : 'unit']
  const costError = errors.unitCost ? openingFieldMessage('unitCost', errors.unitCost) : null
  const unitError = errors.unitCode ? openingFieldMessage('unitCode', errors.unitCode) : null
  const unitsReady = !isMaterial || units.status === 'ready'

  return (
    <Dialog
      title="Valorizar saldo"
      description={`Quantidade em estoque: ${formatItemQuantity(itemKind, quantity, baseUnit)}`}
      onRequestClose={() => void requestClose()}
      initialFocusRef={costRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        className="flex flex-col gap-3.5"
        onSubmit={(event) => void handleSubmit(event)}
        aria-busy={submitting}
        noValidate
      >
        {isMaterial && (
          <div className={fieldClass}>
            <label htmlFor={id('unidade')} className={labelClass}>
              Unidade
            </label>
            {units.status === 'ready' ? (
              <select
                ref={unitRef}
                id={id('unidade')}
                className={inputClass}
                value={unitCode}
                disabled={submitting}
                aria-invalid={unitError ? true : undefined}
                onChange={(event) => update({ unitCode: event.target.value }, ['unitCode'])}
              >
                {units.units.map((code) => (
                  <option key={code} value={code}>
                    {code === baseUnit ? `${UNIT_LABELS[code]} — unidade-base` : UNIT_LABELS[code]}
                  </option>
                ))}
              </select>
            ) : (
              <select id={id('unidade')} className={inputClass} disabled aria-busy="true">
                <option>{units.status === 'loading' ? UNITS_LOADING : 'Indisponível'}</option>
              </select>
            )}
            {units.status === 'failed' && (
              <div className="flex flex-wrap items-center gap-2 text-danger-ink">
                <p role="alert">{UNITS_FAILED}</p>
                <button
                  type="button"
                  className={buttonClass({ variant: 'ghost', size: 'sm' })}
                  onClick={() => {
                    setUnits({ status: 'loading' })
                    setUnitReloads((count) => count + 1)
                  }}
                >
                  {RETRY}
                </button>
              </div>
            )}
            {unitError && <p className={fieldErrorClass}>{unitError}</p>}
          </div>
        )}

        <div className={fieldClass}>
          <label htmlFor={id('custo')} className={labelClass}>
            Custo unitário (R$ por {unitSymbol})
          </label>
          <input
            ref={costRef}
            id={id('custo')}
            className={inputClass}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={draft.unitCost}
            readOnly={submitting}
            aria-invalid={costError ? true : undefined}
            aria-describedby={[costError ? id('custo-erro') : null, id('custo-ajuda')]
              .filter(Boolean)
              .join(' ')}
            onChange={(event) => update({ unitCost: event.target.value }, ['unitCost'])}
          />
          {costError && (
            <p id={id('custo-erro')} className={fieldErrorClass}>
              {costError}
            </p>
          )}
          <p id={id('custo-ajuda')} className={fieldHintClass}>
            {COST_HINT}
          </p>
        </div>

        {failure && (
          <p className={formErrorClass} role="alert">
            {failure.text}
          </p>
        )}
        <div className={dialogActionsClass}>
          <button
            type="button"
            className={buttonClass()}
            disabled={submitting}
            onClick={() => void requestClose()}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className={buttonClass({ variant: 'primary' })}
            disabled={submitting || !unitsReady}
          >
            {failure?.uncertain ? RETRY : 'Valorizar'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

const isUncertainKind = (kind: string) =>
  kind === 'network' || kind === 'unexpected' || kind === 'unavailable'
