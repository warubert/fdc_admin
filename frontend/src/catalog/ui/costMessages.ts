// Textos da ficha de custos da variante. Sem dependência de React e sem texto do servidor.
import type { CatalogError } from '../domain/category'
import type { PriceInputError } from '../domain/price'
import type { CostQuantityError, LossPercentError } from '../domain/variantCosts'
import { commonMutationMessage, general, queryMessage } from './productMessages'
import { VARIANT_GONE } from './variantMessages'

export const COSTS_SAVED = 'Ficha de custos salva.'
export const COSTS_NOT_CALCULATED = 'Não calculado'
export const COSTS_LOADING = 'Carregando custos…'
export const NO_MATERIALS = 'Nenhum material na ficha.'
export const MATERIALS_WITHOUT_COST =
  'Há materiais sem custo unitário. O custo total e a margem só aparecem depois que todos tiverem custo:'
export const MATERIAL_UNNAMED = 'Material indisponível'
export const COST_MATERIALS_NEED_READ =
  'Para incluir materiais, é preciso também a permissão de leitura de materiais.'
export const COST_MATERIALS_TRUNCATED = 'Só os primeiros 1.000 materiais ativos foram carregados.'
export const COST_MATERIALS_FAILED = 'Não foi possível carregar os materiais.'
export const COST_MATERIALS_EMPTY = 'Todos os materiais ativos já estão na ficha.'
export const MONEY_HINT = 'BRL por peça, até duas casas. Ex.: 12,50'
export const LOSS_HINT = 'De 0 a 100, até duas casas. Incide só sobre os materiais.'

const QUANTITY_ERRORS: Record<CostQuantityError, string> = {
  required: 'Informe a quantidade.',
  zero: 'A quantidade precisa ser maior que zero.',
  negative: 'A quantidade precisa ser maior que zero.',
  too_many_decimals: 'Use no máximo seis casas decimais.',
  too_large: 'Quantidade acima do permitido (até 1.000.000.000).',
  ambiguous_dot: 'Use vírgula para separar as casas decimais.',
  invalid: 'Valor inválido. Ex.: 1,5 ou 0,25.',
  duplicate: 'Este material já está na ficha.',
}

const MONEY_ERRORS: Record<PriceInputError, string> = {
  required: 'Informe o valor (use 0 quando não houver).',
  negative: 'O valor não pode ser negativo.',
  too_many_decimals: 'Use no máximo duas casas decimais.',
  too_large: 'Valor acima do permitido (até 12 dígitos antes da vírgula).',
  invalid: 'Valor inválido. Ex.: 12,50.',
}

const LOSS_ERRORS: Record<LossPercentError, string> = {
  required: 'Informe a perda (use 0 quando não houver).',
  negative: 'A perda não pode ser negativa.',
  too_many_decimals: 'Use no máximo duas casas decimais.',
  too_large: 'A perda vai de 0 a 100%.',
  above_100: 'A perda vai de 0 a 100%.',
  invalid: 'Valor inválido. Ex.: 10 ou 7,5.',
}

type FieldErrors = {
  quantity: CostQuantityError
  money: PriceInputError
  loss: LossPercentError
}

/** Texto do erro de um campo do formulário da ficha. */
export function costFieldMessage<K extends keyof FieldErrors>(field: K, error: FieldErrors[K]) {
  const table: Record<keyof FieldErrors, Record<string, string>> = {
    quantity: QUANTITY_ERRORS,
    money: MONEY_ERRORS,
    loss: LOSS_ERRORS,
  }
  return table[field][error]
}

/** Falha ao consultar a ficha. */
export const costLoadMessage = (error: CatalogError): string =>
  queryMessage(error, VARIANT_GONE).text

/** Falha ao salvar a ficha, por tipo de erro. */
export function costSaveMessage(error: CatalogError) {
  switch (error.kind) {
    case 'validation':
      return general('O servidor recusou a ficha. Revise as quantidades e os valores.')
    case 'not_found':
      return general(
        'Algum material da ficha ou a própria variante não está mais disponível. Recarregue a página.',
      )
    default:
      return commonMutationMessage(
        error,
        'Não foi possível confirmar se a ficha foi salva. Confira os custos antes de tentar de novo.',
      )
  }
}
