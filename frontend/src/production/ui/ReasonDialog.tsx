'use client'

import { validateReason } from '../domain/reasonDraft'
import { ActionDialog, type ActionDialogProps } from './ActionDialog'

export type ReasonDialogProps = Omit<ActionDialogProps, 'field' | 'submit'> & {
  /** Envia o motivo aparado e validado. */
  submit: (reason: string) => ReturnType<ActionDialogProps['submit']>
}

/** Ação com motivo obrigatório (cancelar a ordem, pausar, estornar): 1 a 500 caracteres. */
export function ReasonDialog({ submit, ...rest }: ReasonDialogProps) {
  return (
    <ActionDialog
      {...rest}
      field={{
        label: 'Motivo',
        validate: validateReason,
        errors: {
          required: 'Informe o motivo.',
          too_long: 'O motivo deve ter até 500 caracteres.',
        },
      }}
      submit={(value) => submit(value ?? '')}
    />
  )
}
