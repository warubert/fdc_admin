// Textos da ficha técnica por operação e erro (contracts/ui-engineering.md › Mensagens; research
// R5 e R16). Sem React. Todo texto é próprio, em português; a mensagem da API não é exibida.
import type { EngineeringConflictCode, EngineeringError } from '../domain/engineeringError'
import { isUncertain } from '../domain/engineeringError'
import type { ItemDraftErrors, OperationDraftErrors } from '../domain/specificationDraft'

export type EngineeringOperation = 'query' | 'create' | 'save' | 'approve' | 'obsolete' | 'delete'

export interface EngineeringMessage {
  readonly text: string
  /** A escrita pode ter sido aplicada: conferir antes de qualquer nova ação. */
  readonly uncertain: boolean
  /** Oferece "Recarregar versão" (conteúdo desatualizado ou resultado incerto sem chave). */
  readonly reload: boolean
}

export const NO_PERMISSION_AREA = 'Você não tem permissão para acessar esta área.'
export const SERVICE_UNAVAILABLE = 'O serviço está indisponível. Tente novamente em instantes.'
export const VARIANT_UNAVAILABLE = 'Esta variante não está disponível.'
export const VERSION_UNAVAILABLE = 'Esta versão não está disponível.'
const QUERY_FAILED = 'Não foi possível carregar. Tente novamente.'
const SESSION = 'Não foi possível confirmar sua sessão. Envie novamente.'
const FORBIDDEN = 'Você não tem permissão para fazer isso.'
const VALIDATION = 'Confira os dados informados.'
const CONFLICT =
  'Não foi possível salvar por conflito com os dados atuais. Recarregue e tente de novo.'
const WRITE_UNCERTAIN = 'Não foi possível confirmar se a alteração foi salva.'
const CREATE_UNCERTAIN =
  'Não foi possível confirmar se o rascunho foi criado. Tentar de novo usa a mesma chave e não duplica a versão.'
const REFERENCE_GONE = 'Material, centro, máquina ou versão de origem não está disponível.'

export const STALE_REVISION =
  'Esta versão foi alterada em outro lugar. Recarregue para ver o conteúdo atual.'

const REASON_TEXT: Record<EngineeringConflictCode, string> = {
  duplicate_material: 'Este material já está na ficha.',
  duplicate_sequence: 'Já existe uma operação com esta sequência.',
  quantity_precision:
    'A conversão para a unidade-base passaria de seis casas decimais. Use outra unidade ou ajuste a quantidade.',
  too_many_entries: 'A versão pode ter até 200 itens e 100 operações.',
  draft_already_exists: 'Já existe um rascunho aberto.',
  invalid_transition: 'Esta versão não está mais em rascunho. Recarregue para ver o estado atual.',
  stale_revision: STALE_REVISION,
  inactive_reference:
    'A ficha usa um material, centro de trabalho ou máquina inativo. Troque a referência ou reative o cadastro e tente de novo.',
  archived_variant: 'Variante arquivada não recebe nova versão nem aprovação.',
  unit_not_allowed: 'Esta unidade não é permitida para o material.',
  machine_work_center_mismatch: 'A máquina não pertence ao centro de trabalho da operação.',
  incomplete_specification: 'Para aprovar, a versão precisa de ao menos um item e uma operação.',
  idempotency_key_reused: 'Este pedido já foi usado. Confira a lista de versões e tente de novo.',
}

const RELOAD_REASONS: readonly EngineeringConflictCode[] = ['stale_revision', 'invalid_transition']

const message = (text: string, reload = false, uncertain = false): EngineeringMessage => ({
  text,
  reload,
  uncertain,
})

function queryMessage(error: EngineeringError): EngineeringMessage {
  switch (error.kind) {
    case 'forbidden':
      return message(NO_PERMISSION_AREA)
    case 'not_found':
      return message(VERSION_UNAVAILABLE)
    case 'unavailable':
      return message(SERVICE_UNAVAILABLE)
    default:
      return message(QUERY_FAILED)
  }
}

function reasonMessage(error: EngineeringError): EngineeringMessage | null {
  const { reason } = error
  if (!reason) return null
  return message(REASON_TEXT[reason], RELOAD_REASONS.includes(reason))
}

/**
 * Mensagem de uma falha. O código refinado vale só quando o gateway o aceitou para a operação
 * (`reason`); o resultado incerto na criação reutiliza a chave, nas demais escritas pede recarga.
 */
export function engineeringErrorMessage(
  operation: EngineeringOperation,
  error: EngineeringError,
): EngineeringMessage {
  if (operation === 'query') return queryMessage(error)
  const refined = reasonMessage(error)
  if (refined) return refined
  switch (error.kind) {
    case 'validation':
      return message(VALIDATION)
    case 'forbidden':
      return message(FORBIDDEN)
    case 'unauthorized':
      return message(SESSION)
    case 'not_found':
      return message(
        operation === 'save' || operation === 'create' ? REFERENCE_GONE : VERSION_UNAVAILABLE,
      )
    case 'conflict':
      return message(CONFLICT)
    default:
      if (!isUncertain(error)) return message(WRITE_UNCERTAIN)
      return operation === 'create'
        ? message(CREATE_UNCERTAIN, false, true)
        : message(error.kind === 'unavailable' ? SERVICE_UNAVAILABLE : WRITE_UNCERTAIN, true, true)
  }
}

/** Textos dos erros de campo e de formulário (validação local, FR-010). */
const DECIMAL = {
  required: 'Informe o valor.',
  negative: 'O valor não pode ser negativo.',
  invalid: 'Valor inválido. Ex.: 1,5 ou 0,125.',
  too_many_decimals: 'Use no máximo o número de casas decimais permitido.',
  too_large: 'Valor acima do permitido.',
  ambiguous_dot: 'Use vírgula para separar as casas decimais.',
} as const

export const FIELD_ERRORS = {
  materialId: {
    required: 'Escolha o material.',
    duplicate: 'Este material já está na ficha.',
  },
  quantity: { ...DECIMAL, not_positive: 'A quantidade deve ser maior que zero.' },
  unit: {
    required: 'Escolha a unidade.',
    not_allowed: 'Esta unidade não é permitida para o material.',
  },
  plannedLossPercent: { ...DECIMAL, too_high: 'A perda deve ser menor que 100.' },
  sequence: {
    required: 'Informe a sequência.',
    invalid: 'Use apenas números inteiros.',
    out_of_range: 'Use um número de 1 a 9.999.',
    duplicate: 'Já existe uma operação com esta sequência.',
  },
  name: {
    required: 'Informe o nome da operação.',
    too_long: 'Use no máximo 100 caracteres.',
    invalid_chars: 'O nome não pode ter caracteres de controle.',
  },
  workCenterId: { required: 'Escolha o centro de trabalho.' },
  minutes: DECIMAL,
  form: {
    too_many_items: 'A versão pode ter até 200 itens.',
    too_many_operations: 'A versão pode ter até 100 operações.',
    both_times_zero: 'Informe ao menos um dos tempos maior que zero.',
  },
  notes: { too_long: 'Use no máximo 1.000 caracteres.' },
} as const

export type { ItemDraftErrors, OperationDraftErrors }
