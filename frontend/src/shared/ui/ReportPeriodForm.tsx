'use client'

import { useId, useState, type FormEvent } from 'react'
import { parseReportDate, validateReportPeriod, type PeriodError } from '../domain/reportPeriod'
import {
  buttonClass,
  fieldClass,
  fieldErrorClass,
  fieldHintClass,
  formErrorClass,
  inputClass,
  labelClass,
} from './styles'

const ERROR_TEXT: Record<PeriodError, string> = {
  from_required: 'Informe a data inicial.',
  to_required: 'Informe a data final.',
  invalid_date: 'Data inválida.',
  from_after_to: 'A data inicial deve ser anterior ou igual à final.',
  too_long: 'O período pode ter no máximo 366 dias.',
}

export interface ReportPeriodFormProps {
  from: string
  to: string
  /** Ex.: "Dias em UTC; período de até 366 dias". */
  legend: string
  /** Recusa da API (`422`), mostrada no topo sem perder os valores. */
  apiError?: string | null
  /** Só com um período válido. */
  onSubmit: (from: string, to: string) => void
}

/** Período de um relatório; o estado é local e a consulta parte do endereço. */
export function ReportPeriodForm({
  from: initialFrom,
  to: initialTo,
  legend,
  apiError = null,
  onSubmit,
}: ReportPeriodFormProps) {
  const [from, setFrom] = useState(initialFrom)
  const [to, setTo] = useState(initialTo)
  const [error, setError] = useState(() => validateReportPeriod(initialFrom, initialTo))
  const fromId = useId()
  const toId = useId()
  const errorId = useId()

  const onFrom = error === 'from_required' || (error === 'invalid_date' && !parseReportDate(from))

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const invalid = validateReportPeriod(from, to)
    setError(invalid)
    if (!invalid) onSubmit(from, to)
  }

  const field = (
    id: string,
    label: string,
    value: string,
    change: (value: string) => void,
    invalid: boolean,
  ) => (
    <div className={fieldClass}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        type="date"
        className={inputClass}
        value={value}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={invalid ? errorId : undefined}
        onChange={(event) => change(event.target.value)}
      />
      {invalid && error && (
        <p id={errorId} className={fieldErrorClass}>
          {ERROR_TEXT[error]}
        </p>
      )}
    </div>
  )

  return (
    <form
      className="flex flex-col gap-2"
      aria-label="Período do relatório"
      noValidate
      onSubmit={submit}
    >
      {apiError && (
        <p role="alert" className={formErrorClass}>
          {apiError}
        </p>
      )}
      <div className="flex flex-wrap items-start gap-3">
        {field(fromId, 'De', from, setFrom, error !== null && onFrom)}
        {field(toId, 'Até', to, setTo, error !== null && !onFrom)}
        <button type="submit" className={`${buttonClass({ variant: 'primary' })} self-end`}>
          Consultar
        </button>
      </div>
      <p className={fieldHintClass}>{legend}</p>
    </form>
  )
}
