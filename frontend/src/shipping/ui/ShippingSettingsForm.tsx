'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CATALOG_MESSAGE_CLASS, CATALOG_STATUS_CLASS } from '../../catalog/ui/catalogStyles'
import { selectIsAuthenticated, selectIsSwitchingTenant } from '../../identity/state/selectors'
import { useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { buttonClass, fieldErrorClass, formErrorClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { saveShippingSettings } from '../application/shippingThunks'
import {
  emptyRegionDraft,
  hasErrors,
  isDraftEqual,
  MAX_PREPARATION_DAYS,
  MAX_REGIONS,
  toShippingDraft,
  toShippingInput,
  validateShippingDraft,
  type ShippingDraft,
  type ShippingSettings,
} from '../domain/shippingSettings'
import { selectIsCarrierInUse } from '../state/shippingSelectors'
import { RegionFields } from './RegionFields'
import { ShippingField } from './ShippingField'
import {
  dayErrorMessage,
  FIX_FIELDS,
  NO_REGIONS,
  NO_REGIONS_WITH_CARRIER,
  SHIPPING_SAVED,
  shippingErrorMessage,
  TOO_MANY_REGIONS,
} from './shippingMessages'
import { FIELDS_CLASS, FORM_CLASS } from './shippingStyles'

/** Chaves só locais: identificam regiões e modalidades para o React e para os erros. */
let lastKey = 0
const newKey = () => `frete-${++lastKey}`

export interface ShippingSettingsFormProps {
  /** Configuração lida; o rascunho parte dela. */
  settings: ShippingSettings
  /** Falso se um `403` retirar a gestão: o digitado continua visível, sem salvar. */
  canManage: boolean
}

/** Formulário único do frete: uma gravação envia a configuração inteira. */
export function ShippingSettingsForm({ settings, canManage }: ShippingSettingsFormProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const carrierInUse = useAppSelector(selectIsCarrierInUse)
  const [initial] = useState(() => toShippingDraft(settings, newKey))
  const [baseline, setBaseline] = useState(initial)
  const [draft, setDraft] = useState(initial)
  // Após a primeira tentativa, os erros acompanham o que for digitado.
  const [attempts, setAttempts] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const submittingRef = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)
  const addRegionRef = useRef<HTMLButtonElement>(null)

  const errors = attempts > 0 ? validateShippingDraft(draft) : null
  const invalid = errors !== null && hasErrors(errors)
  const blocked = submitting || switching || !canManage
  const dirty = !isDraftEqual(draft, baseline)
  useUnsavedChanges(dirty)

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  // Só ao tentar salvar: o foco vai ao primeiro campo inválido.
  useEffect(() => {
    if (attempts === 0) return
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [attempts])

  const change = (next: ShippingDraft) => {
    setDraft(next)
    setSaved(false)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || blocked) return
    setMessage(null)
    setSaved(false)
    setAttempts((count) => count + 1)
    if (hasErrors(validateShippingDraft(draft))) return

    submittingRef.current = true
    setSubmitting(true)
    const result = await dispatch(saveShippingSettings(toShippingInput(draft)))
    submittingRef.current = false
    setSubmitting(false)
    if (saveShippingSettings.fulfilled.match(result)) {
      const next = toShippingDraft(result.payload, newKey)
      setDraft(next)
      setBaseline(next)
      setAttempts(0)
      setSaved(true)
      return
    }
    // Resposta de outra loja ou de uma sessão encerrada: nada a mostrar aqui.
    if (result.meta.discarded || !result.payload) return
    const error = result.payload
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    setMessage(shippingErrorMessage(error))
  }

  return (
    <form ref={formRef} className={FORM_CLASS} noValidate onSubmit={handleSubmit}>
      {(invalid || message) && (
        <p className={formErrorClass} role="alert">
          {invalid ? FIX_FIELDS : message}
        </p>
      )}
      <fieldset className={FIELDS_CLASS} disabled={blocked}>
        <ShippingField
          label="Dias de preparo"
          hint={`De 0 a ${MAX_PREPARATION_DAYS} dias corridos, somados ao prazo de cada modalidade.`}
          inputMode="numeric"
          value={draft.preparationDays}
          onChange={(preparationDays) => change({ ...draft, preparationDays })}
          error={
            errors?.preparationDays &&
            dayErrorMessage(errors.preparationDays, 'os dias de preparo', MAX_PREPARATION_DAYS)
          }
        />
        {draft.regions.length === 0 && (
          <p className="text-sm text-ink-soft">
            {carrierInUse ? NO_REGIONS_WITH_CARRIER : NO_REGIONS}
          </p>
        )}
        {errors?.regions && <p className={fieldErrorClass}>{TOO_MANY_REGIONS}</p>}
        {draft.regions.map((region, index) => (
          <RegionFields
            key={region.key}
            number={index + 1}
            region={region}
            errors={errors}
            newKey={newKey}
            onChange={(next) =>
              change({
                ...draft,
                regions: draft.regions.map((item) => (item.key === next.key ? next : item)),
              })
            }
            onRemove={() => {
              change({
                ...draft,
                regions: draft.regions.filter((item) => item.key !== region.key),
              })
              addRegionRef.current?.focus()
            }}
          />
        ))}
        <button
          ref={addRegionRef}
          type="button"
          className={`${buttonClass()} self-start`}
          disabled={draft.regions.length >= MAX_REGIONS}
          onClick={() =>
            change({ ...draft, regions: [...draft.regions, emptyRegionDraft(newKey)] })
          }
        >
          Adicionar região
        </button>
      </fieldset>
      {/* Região de status do formulário; continua no DOM quando vazia. */}
      <p
        className={saved ? CATALOG_STATUS_CLASS : CATALOG_MESSAGE_CLASS}
        role="status"
        aria-live="polite"
      >
        {saved ? SHIPPING_SAVED : ''}
      </p>
      <button
        type="submit"
        className={`${buttonClass({ variant: 'primary' })} self-start`}
        disabled={blocked}
        aria-busy={submitting || undefined}
      >
        Salvar
      </button>
    </form>
  )
}
