// Textos do estoque do material (contracts/ui-material-stock.md). Sem React e sem texto do
// servidor.
import type { CatalogError } from '../../catalog/domain/category'
import { commonMutationMessage, general } from '../../catalog/ui/productMessages'
import { movementFieldMessage } from '../../inventory/ui/stockMessages'
import type { MaterialDraftErrors } from '../domain/materialMovementDraft'

export const BALANCE_LABEL = 'Saldo atual'
export const BALANCE_LOADING = 'Carregando saldo…'
export const BALANCE_FAILED = 'Saldo indisponível.'
export const STOCK_SUCCESS = 'Movimento registrado.'
export const MATERIAL_UNAVAILABLE_TITLE = 'Este material não está disponível.'
export const MATERIAL_GONE_AFTER_RECORD = 'Este material não está mais disponível.'
export const INACTIVE_NOTICE = 'Material inativo: reative-o para registrar movimentos.'

export const MOVEMENTS_LOADING = 'Carregando movimentos…'
export const MOVEMENTS_FAILED = 'Não foi possível carregar os movimentos.'
export const MOVEMENTS_EMPTY = 'Nenhum movimento registrado.'
export const MOVEMENTS_NO_OLDER = 'Não há movimentos mais antigos.'

export const AVAILABILITY_TITLE = 'Disponibilidade'
export const AVAILABILITY_EXPLANATION =
  'Saldo físico menos as reservas das ordens de produção ativas.'
export const AVAILABILITY_LOADING = 'Carregando disponibilidade…'
export const AVAILABILITY_FAILED = 'Disponibilidade indisponível.'
export const RESERVATIONS_EMPTY = 'Nenhuma reserva ativa.'
export const RESERVATIONS_TRUNCATED = 'Há mais reservas ativas do que as listadas.'
export const SHORTAGE_LABEL = 'Falta'

export const QUANTITY_HINTS = {
  positive: 'Maior que zero, até seis casas decimais. Ex.: 1,5',
  signed: 'Diferença com sinal, até seis casas. Ex.: -2,5 ou +3',
} as const
export const PROJECTED_NEGATIVE = 'O saldo ficaria negativo.'
export const PROJECTED_OTHER_UNIT = 'O saldo resultante é calculado pelo servidor na unidade-base.'
export const UNIT_COST_HINT = 'Opcional. Até seis casas decimais. Ex.: 12,345678'

const QUANTITY_ERRORS = {
  required: 'Informe a quantidade.',
  invalid: 'Use apenas números. Ex.: 1,5',
  negative: 'Informe um número maior que zero. Para reduzir, use Saída ou Ajuste.',
  zero: 'A quantidade não pode ser zero.',
  too_many_decimals: 'Use no máximo seis casas decimais.',
  too_large: 'Quantidade acima do permitido.',
  ambiguous_dot: 'Use vírgula para separar as casas decimais.',
} as const

const UNIT_ERROR = 'Selecione uma unidade habilitada para o material.'

/** Texto do erro de um campo do diálogo (motivo, observação e custo vêm da etapa 7). */
export function materialFieldMessage<K extends keyof MaterialDraftErrors>(
  field: K,
  error: NonNullable<MaterialDraftErrors[K]>,
): string {
  if (field === 'quantity') return QUANTITY_ERRORS[error as keyof typeof QUANTITY_ERRORS]
  if (field === 'unitCode') return UNIT_ERROR
  return movementFieldMessage(field as 'reason' | 'note' | 'unitCost', error)
}

const CONFLICT =
  'O movimento foi recusado: o saldo ficaria negativo ou a chave já foi usada com outros dados. Confira o saldo e o histórico.'
const REFUSED =
  'O servidor recusou os dados do movimento (unidade, quantidade, material inativo ou custo). Revise os campos.'
const SAVE_UNCERTAIN =
  'Não foi possível confirmar se o movimento foi registrado. Tentar de novo usa a mesma chave e não duplica o movimento.'

export interface MaterialMovementMessage {
  readonly field: 'general'
  readonly text: string
  /** O registro pode ter sido aplicado: a nova tentativa reutiliza a chave. */
  readonly uncertain: boolean
}

/** Mensagem do registro do movimento por tipo de erro (`409` genérico, research R9). */
export function materialSaveMessage(error: CatalogError): MaterialMovementMessage {
  switch (error.kind) {
    case 'conflict':
      return general(CONFLICT)
    case 'validation':
      return general(REFUSED)
    case 'not_found':
      return general(MATERIAL_GONE_AFTER_RECORD)
    default:
      return commonMutationMessage(error, SAVE_UNCERTAIN)
  }
}
