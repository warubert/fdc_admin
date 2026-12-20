'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useConfirmDiscard, useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { formatDecimalText } from '../../materials/domain/conversion'
import { UNIT_LABELS } from '../../materials/domain/unit'
import { ReferenceSelect } from '../../resources/ui/ReferenceSelect'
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
import { loadMaterialUnits } from '../application/referenceThunks'
import { replaceSpecificationContent } from '../application/specificationThunks'
import {
  ITEM_KINDS,
  type ItemKind,
  type SpecificationVersion,
  type UnitCode,
} from '../domain/specification'
import { toContentRequest, withItemAdded, withItemReplaced } from '../domain/specificationContent'
import {
  toItemInput,
  validateItemDraft,
  type ItemDraft,
  type ItemDraftErrors,
} from '../domain/specificationDraft'
import { ITEM_KIND_LABELS } from '../domain/specificationFormat'
import {
  selectCanManageSpecifications,
  selectMaterialOptions,
} from '../state/specificationSelectors'
import { outcomeOf } from './outcome'
import { FIELD_ERRORS } from './specificationMessages'
import { useWriteAction } from './useWriteAction'
import { WriteFailure } from './WriteFailure'

export interface ItemDialogProps {
  version: SpecificationVersion
  /** Posição do item na versão (edição) ou `null` (novo item). */
  index: number | null
  onClose: () => void
  onSaved: (version: SpecificationVersion) => void
  onReload: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Resultado da consulta de unidades de um material; ausente enquanto carrega. */
type Units =
  | { status: 'failed'; materialId: string }
  | { status: 'ready'; materialId: string; list: UnitCode[] }

const EMPTY: ItemDraft = {
  materialId: null,
  kind: 'direct_material',
  quantity: '',
  unit: null,
  plannedLossPercent: '0',
}

/** Valor exato do servidor para o campo: vírgula decimal, sem zeros à direita. */
function toDraft(version: SpecificationVersion, index: number | null): ItemDraft {
  const current = index === null ? undefined : version.items[index]
  if (!current) return EMPTY
  return {
    materialId: current.materialId,
    kind: current.kind,
    quantity: formatDecimalText(current.quantity),
    unit: current.unit,
    plannedLossPercent: formatDecimalText(current.plannedLossPercent),
  }
}

const sameDraft = (a: ItemDraft, b: ItemDraft) =>
  a.materialId === b.materialId &&
  a.kind === b.kind &&
  a.quantity === b.quantity &&
  a.unit === b.unit &&
  a.plannedLossPercent === b.plannedLossPercent

/** "Adicionar item" / "Editar item": salva na hora o conteúdo inteiro (research R4). */
export function ItemDialog({
  version,
  index,
  onClose,
  onSaved,
  onReload,
  returnFocusFallback,
}: ItemDialogProps) {
  const dispatch = useAppDispatch()
  const confirmDiscard = useConfirmDiscard()
  const canManage = useAppSelector(selectCanManageSpecifications)
  const [baseline] = useState(() => toDraft(version, index))
  const [draft, setDraft] = useState<ItemDraft>(baseline)
  const options = useAppSelector((state) => selectMaterialOptions(state, baseline.materialId))
  const [errors, setErrors] = useState<ItemDraftErrors>({})
  const [units, setUnits] = useState<Units | null>(null)
  const [unitReloads, setUnitReloads] = useState(0)
  const write = useWriteAction()
  const materialRef = useRef<HTMLSelectElement>(null)
  const ids = {
    material: useId(),
    materialError: useId(),
    kind: useId(),
    quantity: useId(),
    quantityError: useId(),
    unit: useId(),
    unitError: useId(),
    loss: useId(),
    lossError: useId(),
  }
  const dirty = !sameDraft(draft, baseline)

  useUnsavedChanges(dirty)

  // Unidades permitidas: a base e as conversões do material escolhido (estado local).
  const { materialId } = draft
  useEffect(() => {
    if (!materialId) return
    let active = true
    void dispatch(loadMaterialUnits({ materialId })).then((result) => {
      if (!active) return
      const outcome = outcomeOf<UnitCode[]>(result)
      if (outcome.kind === 'discarded') return
      if (outcome.kind === 'failed') {
        setUnits({ status: 'failed', materialId })
        return
      }
      setUnits({ status: 'ready', materialId, list: outcome.value })
      // Trocar o material limpa a unidade que ele não permite.
      setDraft((current) =>
        current.unit && !outcome.value.includes(current.unit)
          ? { ...current, unit: null }
          : current,
      )
    })
    return () => {
      active = false
    }
  }, [materialId, unitReloads, dispatch])

  const unitsOfMaterial = units?.materialId === materialId ? units : null
  const allowed = unitsOfMaterial?.status === 'ready' ? unitsOfMaterial.list : null
  const unitsLoading = materialId !== null && unitsOfMaterial === null
  const unitsFailed = unitsOfMaterial?.status === 'failed'

  function update(patch: Partial<ItemDraft>) {
    setDraft((current) => ({ ...current, ...patch }))
    setErrors({})
  }

  async function requestClose() {
    if (!dirty || (await confirmDiscard())) onClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (write.submitting || !canManage) return
    const found = validateItemDraft(draft, {
      otherMaterialIds: version.items
        .filter((_, at) => at !== index)
        .map((entry) => entry.materialId),
      allowedUnits: allowed,
      itemCount: version.items.length,
      editing: index !== null,
    })
    const input = toItemInput(draft)
    if (Object.keys(found).length > 0 || !input) {
      setErrors(found)
      return
    }
    setErrors({})
    const base = toContentRequest(version)
    const request =
      index === null ? withItemAdded(base, input) : withItemReplaced(base, index, input)
    const outcome = await write.run<SpecificationVersion>('save', () =>
      dispatch(replaceSpecificationContent({ id: version.id, request })),
    )
    if (outcome?.kind === 'done') onSaved(outcome.value)
  }

  const title = index === null ? 'Adicionar item' : 'Editar item'
  const quantityError = errors.quantity ? FIELD_ERRORS.quantity[errors.quantity] : null
  const lossError = errors.plannedLossPercent
    ? FIELD_ERRORS.plannedLossPercent[errors.plannedLossPercent]
    : null
  const unitError = errors.unit ? FIELD_ERRORS.unit[errors.unit] : null
  const materialError = errors.materialId ? FIELD_ERRORS.materialId[errors.materialId] : null

  return (
    <Dialog
      title={title}
      onRequestClose={() => void requestClose()}
      initialFocusRef={materialRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        aria-label={title}
        className="flex flex-col gap-3.5"
        onSubmit={(event) => void handleSubmit(event)}
        aria-busy={write.submitting}
        noValidate
      >
        <ReferenceSelect
          id={ids.material}
          errorId={ids.materialError}
          label="Material"
          placeholder="Escolha o material"
          value={draft.materialId ?? ''}
          options={options}
          optionLabel={(material) => material.name}
          error={materialError}
          disabled={write.submitting}
          selectRef={materialRef}
          onChange={(id) => update({ materialId: id === '' ? null : id })}
        />
        <div className={fieldClass}>
          <label htmlFor={ids.kind} className={labelClass}>
            Tipo
          </label>
          <select
            id={ids.kind}
            className={inputClass}
            value={draft.kind}
            disabled={write.submitting}
            onChange={(event) => update({ kind: event.target.value as ItemKind })}
          >
            {ITEM_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {ITEM_KIND_LABELS[kind]}
              </option>
            ))}
          </select>
        </div>
        <div className={fieldClass}>
          <label htmlFor={ids.quantity} className={labelClass}>
            Quantidade por unidade da variante
          </label>
          <input
            id={ids.quantity}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            className={inputClass}
            value={draft.quantity}
            readOnly={write.submitting}
            aria-invalid={quantityError ? true : undefined}
            aria-describedby={quantityError ? ids.quantityError : undefined}
            onChange={(event) => update({ quantity: event.target.value })}
          />
          {quantityError && (
            <p id={ids.quantityError} className={fieldErrorClass}>
              {quantityError}
            </p>
          )}
        </div>
        <div className={fieldClass}>
          <label htmlFor={ids.unit} className={labelClass}>
            Unidade
          </label>
          <select
            id={ids.unit}
            className={inputClass}
            value={draft.unit ?? ''}
            disabled={write.submitting || !materialId || unitsLoading}
            aria-invalid={unitError ? true : undefined}
            aria-describedby={unitError ? ids.unitError : undefined}
            onChange={(event) =>
              update({ unit: event.target.value === '' ? null : (event.target.value as UnitCode) })
            }
          >
            <option value="">Escolha a unidade</option>
            {(allowed ?? (draft.unit ? [draft.unit] : [])).map((code) => (
              <option key={code} value={code}>
                {UNIT_LABELS[code]}
              </option>
            ))}
          </select>
          {unitsLoading && <p className={fieldHintClass}>Carregando unidades…</p>}
          {unitsFailed && (
            <div className="flex flex-wrap items-center gap-3">
              <p className={fieldErrorClass} role="alert">
                Não foi possível carregar as unidades.
              </p>
              <button
                type="button"
                className={buttonClass({ size: 'sm' })}
                aria-label="Tentar de novo: unidades"
                onClick={() => {
                  setUnits(null)
                  setUnitReloads((count) => count + 1)
                }}
              >
                Tentar de novo
              </button>
            </div>
          )}
          {unitError && (
            <p id={ids.unitError} className={fieldErrorClass}>
              {unitError}
            </p>
          )}
        </div>
        <div className={fieldClass}>
          <label htmlFor={ids.loss} className={labelClass}>
            Perda planejada (%)
          </label>
          <input
            id={ids.loss}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            className={inputClass}
            value={draft.plannedLossPercent}
            readOnly={write.submitting}
            aria-invalid={lossError ? true : undefined}
            aria-describedby={lossError ? ids.lossError : undefined}
            onChange={(event) => update({ plannedLossPercent: event.target.value })}
          />
          {lossError && (
            <p id={ids.lossError} className={fieldErrorClass}>
              {lossError}
            </p>
          )}
        </div>
        {errors.form && (
          <p className={fieldErrorClass} role="alert">
            {FIELD_ERRORS.form[errors.form]}
          </p>
        )}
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
