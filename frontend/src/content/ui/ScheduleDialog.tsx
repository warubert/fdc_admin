'use client'

import { useRef, useState, type FormEvent } from 'react'
import { Dialog } from '../../shared/ui/Dialog'
import { Field } from '../../shared/ui/Field'
import {
  buttonClass,
  dialogActionsClass,
  dialogTextClass,
  formErrorClass,
} from '../../shared/ui/styles'
import { timeZoneLabel } from '../../storefront/domain/settings'
import { validateSchedule, type Schedule, type ScheduleErrors } from '../domain/publication'

const START_ERRORS = { required: 'Informe o início.', invalid: 'Data inválida.' }
const END_ERRORS = {
  invalid: 'Data inválida.',
  before_start: 'O fim deve ser depois do início.',
  past: 'O fim deve ser no futuro.',
}

export interface ScheduleDialogProps {
  timeZone: string
  loadingTimeZone?: boolean
  /** Instante atual em milissegundos. */
  now: () => number
  /** Resolve a mensagem de recusa, ou `null`. */
  onSchedule: (schedule: Schedule) => Promise<string | null>
  onClose: () => void
}

/** Janela de publicação no fuso da loja, enviada em segundos UTC. */
export function ScheduleDialog({
  timeZone,
  loadingTimeZone = false,
  now,
  onSchedule,
  onClose,
}: ScheduleDialogProps) {
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [errors, setErrors] = useState<ScheduleErrors>({})
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (running.current || loadingTimeZone) return
    const result = validateSchedule({ start, end }, timeZone, Math.floor(now() / 1000))
    setMessage(null)
    if ('errors' in result) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    running.current = true
    setBusy(true)
    const refusal = await onSchedule(result.value)
    running.current = false
    setBusy(false)
    setMessage(refusal)
  }

  return (
    <Dialog
      title="Agendar publicação"
      onRequestClose={() => {
        if (!running.current) onClose()
      }}
    >
      <form className="flex flex-col gap-3" noValidate onSubmit={(event) => void submit(event)}>
        <p className={dialogTextClass}>
          {loadingTimeZone
            ? 'Carregando o fuso da loja…'
            : `Horários no fuso ${timeZoneLabel(timeZone)}.`}
        </p>
        <Field
          label="Início"
          type="datetime-local"
          value={start}
          onChange={setStart}
          error={errors.start && START_ERRORS[errors.start]}
        />
        <Field
          label="Fim (opcional)"
          type="datetime-local"
          value={end}
          onChange={setEnd}
          error={errors.end && END_ERRORS[errors.end]}
        />
        {message && (
          <p className={formErrorClass} role="alert">
            {message}
          </p>
        )}
        <div className={dialogActionsClass}>
          <button type="button" className={buttonClass()} disabled={busy} onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            className={buttonClass({ variant: 'primary' })}
            disabled={busy || loadingTimeZone}
            aria-busy={busy || undefined}
          >
            Agendar
          </button>
        </div>
      </form>
    </Dialog>
  )
}
