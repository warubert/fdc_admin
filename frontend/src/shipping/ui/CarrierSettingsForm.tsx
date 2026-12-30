'use client'

import { useEffect, useState } from 'react'
import { NOTICE_CLASS } from '../../catalog/ui/catalogStyles'
import { isAmbiguous } from '../../shared/application/gatewayThunk'
import { errorText } from '../../shared/ui/errorText'
import { buttonClass, formErrorClass } from '../../shared/ui/styles'
import { useAction } from '../../shared/ui/useAction'
import { useDraftForm } from '../../shared/ui/useDraftForm'
import { useAppDispatch } from '../../store/hooks'
import { saveCarrier } from '../application/shippingThunks'
import {
  toCarrierDraft,
  toCarrierInput,
  validateCarrierDraft,
  type Carrier,
  type CarrierDraft,
} from '../domain/carrier'
import type { ShippingError } from '../domain/shippingSettings'
import { CARRIER_REASONS, MINIMUM_HINT, ORIGIN_NOT_FOUND } from './carrierMessages'
import { ShippingField } from './ShippingField'
import { moneyErrorMessage, postalCodeErrorMessage } from './shippingMessages'
import { FIELDS_CLASS } from './shippingStyles'

function validate(draft: CarrierDraft) {
  const errors = validateCarrierDraft(draft)
  return {
    ...(errors.originPostalCode && {
      originPostalCode: postalCodeErrorMessage(
        errors.originPostalCode,
        'o CEP de origem para ativar o SuperFrete',
      ),
    }),
    ...(errors.freeShippingMinSubtotal && {
      freeShippingMinSubtotal: moneyErrorMessage(errors.freeShippingMinSubtotal, 'o valor'),
    }),
  }
}

export interface CarrierSettingsFormProps {
  carrier: Carrier
  canManage: boolean
  onSubmit: () => void
  onSaved: () => void
  onUncertain: () => void
}

/** Ativação, CEP de origem e frete grátis do SuperFrete; o `PUT` leva sempre os três. */
export function CarrierSettingsForm({
  carrier,
  canManage,
  onSubmit,
  onSaved,
  onUncertain,
}: CarrierSettingsFormProps) {
  const dispatch = useAppDispatch()
  const [initial] = useState(() => toCarrierDraft(carrier))
  const { draft, set, errors, submit, formRef } = useDraftForm(initial, validate)
  const { busy, blocked, waiting, error, run } = useAction<ShippingError>()
  const disabled = busy || !canManage
  const unknownOrigin = error?.reason === 'carrier_origin_not_found'

  // Depois da resposta: durante o envio os campos estão desabilitados e não recebem foco.
  useEffect(() => {
    if (unknownOrigin) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [unknownOrigin, formRef])

  async function save(current: CarrierDraft) {
    const result = await run<Carrier>(() => dispatch(saveCarrier(toCarrierInput(current))))
    if (result.ok) {
      onSaved()
      return toCarrierDraft(result.value)
    }
    if (isAmbiguous(result.error)) onUncertain()
    return null
  }

  return (
    <form
      ref={formRef}
      className="flex flex-col gap-4 border-t border-line pt-4"
      noValidate
      onSubmit={(event) => {
        if (blocked || !canManage) {
          event.preventDefault()
          return
        }
        onSubmit()
        void submit(event, save)
      }}
    >
      {error && !unknownOrigin && (
        <p className={formErrorClass} role="alert">
          {errorText(error, CARRIER_REASONS, waiting)}
        </p>
      )}
      <fieldset className={FIELDS_CLASS} disabled={disabled}>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.enabled}
            onChange={(event) => set('enabled', event.target.checked)}
          />
          Cotar o frete pelo SuperFrete
        </label>
        {/* Ao marcar, antes de salvar; depois de salvo, o aviso é o da seção. */}
        {draft.enabled && !carrier.enabled && carrier.status === 'disconnected' && (
          <p className={NOTICE_CLASS}>
            Sem conexão com o SuperFrete, a tabela por região continua em uso.
          </p>
        )}
        <ShippingField
          label="CEP de origem"
          hint="De onde os pedidos são enviados. Obrigatório para ativar o SuperFrete."
          inputMode="numeric"
          value={draft.originPostalCode}
          onChange={(value) => set('originPostalCode', value)}
          error={errors.originPostalCode ?? (unknownOrigin ? ORIGIN_NOT_FOUND : undefined)}
        />
        <ShippingField
          label="Subtotal mínimo para frete grátis no SuperFrete (R$)"
          hint={MINIMUM_HINT}
          inputMode="decimal"
          value={draft.freeShippingMinSubtotal}
          onChange={(value) => set('freeShippingMinSubtotal', value)}
          error={errors.freeShippingMinSubtotal}
        />
      </fieldset>
      <button
        type="submit"
        className={`${buttonClass({ variant: 'primary' })} self-start`}
        disabled={blocked || !canManage}
        aria-busy={busy || undefined}
      >
        Salvar SuperFrete
      </button>
    </form>
  )
}
