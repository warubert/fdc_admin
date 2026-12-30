'use client'

import { useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react'
import {
  FORM_CLASS,
  GROUP_CLASS,
  GROUP_TITLE_CLASS,
  NOTICE_CLASS,
} from '../../content/ui/contentStyles'
import { Field, SelectField } from '../../shared/ui/Field'
import { buttonClass, fieldHintClass, formErrorClass } from '../../shared/ui/styles'
import { useDirtyReport } from '../../shared/ui/useDirtyReport'
import { useDraftForm } from '../../shared/ui/useDraftForm'
import {
  MAX_CODE_LENGTH,
  normalizeCouponCode,
  validateCouponDraft,
  type Coupon,
  type CouponDraft,
  type CouponErrors,
  type DiscountType,
  type EditableStatus,
} from '../domain/coupon'
import { COUPON_STATUS_LABELS } from '../domain/couponLabels'
import { CODE_TAKEN, DISCOUNT_NOTICE } from './couponMessages'

const TYPES: readonly { value: DiscountType; label: string }[] = [
  { value: 'percentage', label: 'Porcentagem' },
  { value: 'fixed_brl', label: 'Valor fixo em reais' },
]
const STATUSES = (['draft', 'active', 'inactive'] as const).map((value) => ({
  value,
  label: COUPON_STATUS_LABELS[value],
}))

/** Data pela metade: o navegador entrega o valor vazio, que passaria por "sem data". */
function incompleteDates(form: HTMLFormElement): CouponErrors {
  const [start, end] = form.querySelectorAll<HTMLInputElement>('input[type="datetime-local"]')
  const message = 'Complete a data e a hora ou limpe o campo.'
  return {
    ...(start?.validity.badInput && { startsAt: message }),
    ...(end?.validity.badInput && { expiresAt: message }),
  }
}

export function CouponForm({
  initial,
  saved,
  timeZone,
  timeZoneNote,
  takenCode,
  message,
  busy,
  submitLabel,
  onSave,
  onDirtyChange,
}: {
  initial: CouponDraft
  /** Cupom em edição; ausente na criação. */
  saved?: Coupon
  timeZone: string
  timeZoneNote: string
  /** Código que o servidor recusou por já existir. */
  takenCode: string | null
  message: ReactNode
  busy: boolean
  submitLabel: string
  onSave: (draft: CouponDraft) => Promise<CouponDraft | null>
  onDirtyChange?: (dirty: boolean) => void
}) {
  const incomplete = useRef<CouponErrors>({})
  const { draft, set, errors, dirty, submit, formRef } = useDraftForm(initial, (next) => ({
    ...validateCouponDraft(next, timeZone, saved),
    ...incomplete.current,
  }))
  useDirtyReport(dirty, onDirtyChange)
  const zoneId = useId()

  // Recusa do servidor num campo: o foco vai a ele, como numa validação local.
  useEffect(() => {
    if (takenCode) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [takenCode, formRef])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (busy) {
      event.preventDefault()
      return
    }
    incomplete.current = incompleteDates(event.currentTarget)
    void submit(event, onSave)
  }

  const isTaken = takenCode !== null && normalizeCouponCode(draft.code) === takenCode
  const percentage = draft.discountType === 'percentage'

  return (
    <form ref={formRef} className={FORM_CLASS} noValidate onSubmit={handleSubmit}>
      <p className={NOTICE_CLASS}>{DISCOUNT_NOTICE}</p>
      <Field
        label="Código"
        hint="Letras sem acento, números, hífen e sublinhado. É gravado em maiúsculas."
        maxLength={MAX_CODE_LENGTH}
        uppercase
        value={draft.code}
        onChange={(value) => set('code', value)}
        error={errors.code ?? (isTaken ? CODE_TAKEN : undefined)}
      />
      <SelectField
        label="Tipo"
        value={draft.discountType}
        options={TYPES}
        onChange={(value) => set('discountType', value as DiscountType)}
      />
      <Field
        label={percentage ? 'Valor (%)' : 'Valor (R$)'}
        hint={percentage ? 'Até 100, como 10 ou 12,5.' : 'Até duas casas, como 30 ou 12,50.'}
        inputMode="decimal"
        value={draft.discountValue}
        onChange={(value) => set('discountValue', value)}
        error={errors.discountValue}
      />
      <fieldset className={GROUP_CLASS} aria-describedby={zoneId}>
        <legend className={GROUP_TITLE_CLASS}>Validade</legend>
        <p id={zoneId} className={fieldHintClass}>
          {timeZoneNote}
        </p>
        <Field
          label="Início (opcional)"
          type="datetime-local"
          value={draft.startsAt}
          onChange={(value) => set('startsAt', value)}
          error={errors.startsAt}
        />
        <Field
          label="Fim (opcional)"
          type="datetime-local"
          value={draft.expiresAt}
          onChange={(value) => set('expiresAt', value)}
          error={errors.expiresAt}
        />
      </fieldset>
      <fieldset className={GROUP_CLASS}>
        <legend className={GROUP_TITLE_CLASS}>Limites de uso</legend>
        <Field
          label="Limite total de usos (opcional)"
          inputMode="numeric"
          value={draft.usageLimit}
          onChange={(value) => set('usageLimit', value)}
          error={errors.usageLimit}
        />
        <Field
          label="Limite por cliente (opcional)"
          hint="Com este limite, o cupom só vale para quem entrou na conta."
          inputMode="numeric"
          value={draft.perCustomerLimit}
          onChange={(value) => set('perCustomerLimit', value)}
          error={errors.perCustomerLimit}
        />
      </fieldset>
      <SelectField
        label="Situação"
        hint="A loja só aceita o cupom ativo."
        value={draft.status}
        options={STATUSES}
        onChange={(value) => set('status', value as EditableStatus)}
      />
      {message && (
        <div className={formErrorClass} role="alert">
          {message}
        </div>
      )}
      <button
        type="submit"
        className={`${buttonClass({ variant: 'primary' })} self-start`}
        disabled={busy}
        aria-busy={busy || undefined}
      >
        {submitLabel}
      </button>
    </form>
  )
}
