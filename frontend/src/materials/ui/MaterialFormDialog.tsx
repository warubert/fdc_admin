'use client'

import Link from 'next/link'
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import type { CatalogError } from '../../catalog/domain/category'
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
import { loadMaterialCategoryIndex } from '../application/materialCategoryThunks'
import {
  createMaterial,
  loadMaterial,
  loadMaterialUnits,
  updateMaterial,
} from '../application/materialThunks'
import {
  draftFromMaterial,
  isMaterialDraftDirty,
  toMaterialCreateInput,
  toMaterialUpdateInput,
  validateMaterialDraft,
  type Material,
  type MaterialDetails,
  type MaterialDraft,
  type MaterialDraftErrors,
} from '../domain/material'
import { DIMENSION_LABELS, isUnitCode, UNIT_LABELS, unitsByDimension } from '../domain/unit'
import {
  selectCanManageMaterials,
  selectMaterialCategoryIndex,
  selectMaterialUnits,
} from '../state/materialSelectors'
import {
  ACCESS_CATEGORY_HINT,
  BASE_UNIT_HINT,
  CATEGORIES_TRUNCATED,
  materialErrorMessage,
  type MaterialMessage,
} from './materialMessages'
import { MATERIAL_CATEGORIES_PATH } from './materialsRoute'
import { MATERIAL_LINK_CLASS } from './materialsStyles'

const EMPTY_DRAFT: MaterialDraft = { name: '', categoryId: null, baseUnit: null }

const FIELD_ERRORS = {
  name: { required: 'Informe o nome.', too_long: 'Use no máximo 200 caracteres.' },
  categoryId: { required: 'Escolha a categoria.' },
  baseUnit: { required: 'Escolha a unidade-base.' },
} as const

export type MaterialSavedKind = 'created' | 'updated'

type ModeProps =
  | { mode: 'create' }
  | {
      mode: 'edit'
      material: Material
      /** O material editado não existe mais (o `404` do `PUT` não distingue categoria e material). */
      onGone: () => void
    }

export type MaterialFormDialogProps = ModeProps & {
  onClose: () => void
  onSaved: (kind: MaterialSavedKind, details: MaterialDetails) => void
  /** Resultado incerto: os dados precisam ser recarregados para conferência. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Formulário de material em diálogo; rascunho e erros ficam no componente, fora do store. */
export function MaterialFormDialog(props: MaterialFormDialogProps) {
  const { onClose, onSaved, onRefresh, returnFocusFallback } = props
  const editing = props.mode === 'edit' ? props.material : null
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const canManage = useAppSelector(selectCanManageMaterials)
  const index = useAppSelector(selectMaterialCategoryIndex)
  const units = useAppSelector(selectMaterialUnits)
  const [baseline] = useState<MaterialDraft>(() =>
    editing ? draftFromMaterial(editing) : EMPTY_DRAFT,
  )
  const [draft, setDraft] = useState<MaterialDraft>(baseline)
  const [fieldErrors, setFieldErrors] = useState<MaterialDraftErrors>({})
  const [message, setMessage] = useState<MaterialMessage | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const categoryRef = useRef<HTMLSelectElement>(null)
  const baseUnitRef = useRef<HTMLSelectElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const ids = {
    name: useId(),
    nameError: useId(),
    category: useId(),
    categoryError: useId(),
    baseUnit: useId(),
    baseUnitError: useId(),
    baseUnitHint: useId(),
  }

  // O índice de categorias e as unidades são consultados ao abrir o formulário.
  const creating = editing === null
  useEffect(() => {
    void dispatch(loadMaterialCategoryIndex())
    if (creating) void dispatch(loadMaterialUnits())
  }, [dispatch, creating])

  const dirty = isMaterialDraftDirty(draft, baseline)
  useUnsavedChanges(dirty)

  const categoryOptions = useMemo(() => {
    const options = [...index.items]
    if (editing && !options.some((item) => item.id === editing.categoryId)) {
      options.push({ id: editing.categoryId, name: editing.categoryName })
    }
    return options
  }, [index.items, editing])
  const groups = useMemo(() => unitsByDimension(units.items), [units.items])

  useEffect(() => {
    if (!message) return
    const target = !canManage
      ? cancelRef.current
      : message.field === 'category'
        ? categoryRef.current
        : submitRef.current
    target?.focus()
  }, [message, canManage])

  function update(patch: Partial<MaterialDraft>) {
    setDraft((current) => ({ ...current, ...patch }))
  }

  async function requestClose() {
    if (await confirmDiscard()) onClose()
  }

  const indexReady = index.status === 'ready'
  const noCategories = creating && indexReady && index.items.length === 0
  const indexFailed = index.status === 'failed'
  const unitsFailed = creating && units.status === 'failed'
  const loadingData =
    index.status === 'idle' ||
    index.status === 'loading' ||
    (creating && (units.status === 'idle' || units.status === 'loading'))
  const blocked = !canManage || noCategories || indexFailed || unitsFailed || loadingData

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || blocked) return
    const errors = validateMaterialDraft(draft, editing ? 'edit' : 'create')
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      if (errors.name) nameRef.current?.focus()
      else if (errors.categoryId) categoryRef.current?.focus()
      else baseUnitRef.current?.focus()
      return
    }
    setFieldErrors({})
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    let failure: CatalogError | null = null
    if (editing) {
      const input = toMaterialUpdateInput(draft)
      if (input) {
        const result = await dispatch(updateMaterial({ id: editing.id, input }))
        if (updateMaterial.fulfilled.match(result)) onSaved('updated', result.payload)
        else if (!result.meta.discarded) failure = result.payload ?? null
      }
    } else {
      const input = toMaterialCreateInput(draft)
      if (input) {
        const result = await dispatch(createMaterial(input))
        if (createMaterial.fulfilled.match(result)) onSaved('created', result.payload)
        else if (!result.meta.discarded) failure = result.payload ?? null
      }
    }
    submittingRef.current = false
    setSubmitting(false)
    if (failure) await handleFailure(failure)
  }

  async function handleFailure(error: CatalogError) {
    // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    if (error.kind === 'not_found') {
      void dispatch(loadMaterialCategoryIndex())
      if (editing && props.mode === 'edit') {
        // O 404 do PUT é ambíguo: consulta o material de novo para saber se ele sumiu.
        const reload = await dispatch(loadMaterial({ id: editing.id }))
        if (loadMaterial.rejected.match(reload)) {
          if (reload.meta.discarded) return
          if (reload.payload?.kind === 'not_found') {
            props.onGone()
            return
          }
        }
      }
    }
    const next = materialErrorMessage('material_save', error)
    setMessage(next)
    if (next.uncertain) onRefresh()
  }

  const errorText = (field: 'name' | 'categoryId' | 'baseUnit') => {
    const code = fieldErrors[field]
    if (!code) return null
    return (FIELD_ERRORS[field] as Record<string, string>)[code]
  }
  const nameError = errorText('name')
  const categoryError =
    errorText('categoryId') ?? (message?.field === 'category' ? message.text : null)
  const baseUnitError = errorText('baseUnit')
  const generalMessage = message?.field === 'general' ? message : null

  return (
    <Dialog
      title={editing ? 'Editar material' : 'Novo material'}
      onRequestClose={() => void requestClose()}
      initialFocusRef={noCategories ? cancelRef : nameRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        className="flex flex-col gap-3.5"
        onSubmit={handleSubmit}
        aria-busy={submitting || loadingData}
        noValidate
      >
        {noCategories ? (
          <div className="flex flex-col items-start gap-2 text-sm">
            <p>{ACCESS_CATEGORY_HINT}</p>
            <Link href={MATERIAL_CATEGORIES_PATH} className={MATERIAL_LINK_CLASS}>
              Categorias de material
            </Link>
          </div>
        ) : (
          <>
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
                  {nameError}
                </p>
              )}
            </div>
            <div className={fieldClass}>
              <label htmlFor={ids.category} className={labelClass}>
                Categoria (obrigatório)
              </label>
              <select
                ref={categoryRef}
                id={ids.category}
                className={inputClass}
                value={draft.categoryId ?? ''}
                aria-invalid={categoryError ? true : undefined}
                aria-describedby={categoryError ? ids.categoryError : undefined}
                onChange={(event) => update({ categoryId: event.target.value || null })}
              >
                <option value="">Escolha uma categoria</option>
                {categoryOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              {categoryError && (
                <p id={ids.categoryError} className={fieldErrorClass}>
                  {categoryError}
                </p>
              )}
              {indexFailed && index.error && (
                <div className="flex flex-col items-start gap-2">
                  <p className={fieldErrorClass} role="alert">
                    {materialErrorMessage('query', index.error).text}
                  </p>
                  <button
                    type="button"
                    className={buttonClass({ size: 'sm' })}
                    onClick={() => void dispatch(loadMaterialCategoryIndex())}
                  >
                    Tentar novamente
                  </button>
                </div>
              )}
              {index.truncated && <p className={fieldHintClass}>{CATEGORIES_TRUNCATED}</p>}
            </div>
            {editing ? (
              <div className={fieldClass}>
                <span className={labelClass}>Unidade-base</span>
                <p className="text-sm">{UNIT_LABELS[editing.baseUnit]}</p>
              </div>
            ) : (
              <div className={fieldClass}>
                <label htmlFor={ids.baseUnit} className={labelClass}>
                  Unidade-base (obrigatório)
                </label>
                <select
                  ref={baseUnitRef}
                  id={ids.baseUnit}
                  className={inputClass}
                  value={draft.baseUnit ?? ''}
                  aria-invalid={baseUnitError ? true : undefined}
                  aria-describedby={[baseUnitError ? ids.baseUnitError : null, ids.baseUnitHint]
                    .filter(Boolean)
                    .join(' ')}
                  onChange={(event) =>
                    update({ baseUnit: isUnitCode(event.target.value) ? event.target.value : null })
                  }
                >
                  <option value="">Escolha a unidade-base</option>
                  {groups.map((group) => (
                    <optgroup key={group.dimension} label={DIMENSION_LABELS[group.dimension]}>
                      {group.units.map((unit) => (
                        <option key={unit.code} value={unit.code}>
                          {UNIT_LABELS[unit.code]}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                {baseUnitError && (
                  <p id={ids.baseUnitError} className={fieldErrorClass}>
                    {baseUnitError}
                  </p>
                )}
                <p id={ids.baseUnitHint} className={fieldHintClass}>
                  {BASE_UNIT_HINT}
                </p>
                {unitsFailed && units.error && (
                  <div className="flex flex-col items-start gap-2">
                    <p className={fieldErrorClass} role="alert">
                      {materialErrorMessage('query', units.error).text}
                    </p>
                    <button
                      type="button"
                      className={buttonClass({ size: 'sm' })}
                      onClick={() => void dispatch(loadMaterialUnits())}
                    >
                      Tentar novamente
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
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
          {!noCategories && (
            <button
              ref={submitRef}
              type="submit"
              className={buttonClass({ variant: 'primary' })}
              disabled={submitting || blocked}
            >
              {editing ? 'Salvar alterações' : 'Criar material'}
            </button>
          )}
        </div>
      </form>
    </Dialog>
  )
}
