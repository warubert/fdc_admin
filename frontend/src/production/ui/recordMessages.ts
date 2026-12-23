// Mensagens de validação dos formulários de apontamento e entrega, em português.
import type { WorkDateError } from '../domain/recordDrafts'
import type { QuantityError, PiecesError } from '../domain/recordDrafts'

export const quantityMessage = (error: QuantityError, noun = 'quantidade'): string => {
  const subject = noun === 'horas' ? 'As horas' : 'A quantidade'
  switch (error) {
    case 'required':
      return noun === 'horas' ? 'Informe as horas.' : 'Informe a quantidade.'
    case 'zero':
    case 'negative':
      return `${subject} deve ser maior que zero.`
    case 'too_many_decimals':
      return 'Use no máximo 6 casas decimais.'
    case 'too_large':
      return 'O valor é grande demais.'
    case 'ambiguous_dot':
      return 'Use vírgula para os decimais (ex.: 1,234).'
    case 'invalid':
      return 'Informe um número válido.'
  }
}

export const piecesMessage = (error: PiecesError): string => {
  switch (error) {
    case 'required':
      return 'Informe a quantidade de peças.'
    case 'out_of_range':
      return 'A quantidade deve estar entre 1 e 1.000.000.'
    case 'invalid':
      return 'Use apenas números inteiros.'
  }
}

export const WORK_DATE_MESSAGES: Record<WorkDateError, string> = {
  required: 'Informe a data de trabalho.',
  invalid: 'Informe uma data válida.',
  future: 'A data de trabalho não pode ser futura.',
}

export const OPERATION_MESSAGES = {
  required: 'Escolha a operação.',
  not_started: 'Inicie a operação antes de apontar tempo.',
} as const

export const REASON_MESSAGES = {
  required: 'Informe o motivo.',
  too_long: 'O motivo deve ter até 500 caracteres.',
} as const
