// Textos da área de materiais por operação e erro (contracts/ui-materials.md). Sem React.
import type { CatalogError } from '../../catalog/domain/category'
import { commonMutationMessage, general, queryMessage } from '../../catalog/ui/productMessages'
import type { UnitCostInputError } from '../domain/unitCost'

/** Onde a mensagem aparece no formulário. */
export type MaterialMessageField = 'name' | 'category' | 'general'

export interface MaterialMessage {
  readonly field: MaterialMessageField
  readonly text: string
  /** A operação pode ter sido aplicada: conferir os dados, sem reenvio automático. */
  readonly uncertain: boolean
}

export type MaterialOperation =
  | 'query'
  | 'material_query'
  | 'category_save'
  | 'category_delete'
  | 'material_save'
  | 'status'
  | 'enable'
  | 'remove'
  | 'unit_cost'

export const MATERIAL_GONE = 'Este material não está disponível.'
export const CATEGORY_GONE = 'Esta categoria não está mais disponível.'
export const QUERY_FORBIDDEN = 'Você não tem permissão para ver os materiais desta loja.'
export const ACCESS_CATEGORY_HINT = 'Cadastre uma categoria de material antes de criar materiais.'
export const CATEGORIES_TRUNCATED = 'Só as primeiras 1.000 categorias foram carregadas.'
export const BASE_UNIT_HINT = 'A unidade-base não poderá ser alterada depois.'
export const NO_COMPATIBLE_UNITS = 'Não há outras unidades compatíveis com a unidade-base.'

export const CATEGORY_SUCCESS = {
  created: 'Categoria criada.',
  renamed: 'Categoria renomeada.',
  deleted: 'Categoria excluída.',
} as const

export const MATERIAL_SUCCESS = {
  created: 'Material criado.',
  updated: 'Material atualizado.',
  inactivated: 'Material inativado.',
  reactivated: 'Material reativado.',
  enabled: 'Unidade habilitada.',
  removed: 'Unidade removida.',
  unitCostSaved: 'Custo unitário atualizado.',
  unitCostCleared: 'Custo unitário removido.',
} as const

/** Custo nulo nunca aparece como zero. */
export const UNIT_COST_EMPTY = 'Sem custo'
export const UNIT_COST_REPLACED_HINT =
  'O próximo recebimento de compra deste material substitui o valor informado aqui.'
export const UNIT_COST_HINT =
  'Até seis casas decimais. Ex.: 12,345678. Deixe em branco para remover o custo.'

const INVALID_COST = 'Valor inválido. Ex.: 12,50 ou 0,125.'
const UNIT_COST_FIELD_ERRORS: Record<Exclude<UnitCostInputError, 'required'>, string> = {
  invalid: INVALID_COST,
  negative: 'O custo não pode ser negativo.',
  too_many_decimals: 'Use no máximo seis casas decimais.',
  too_large: 'Valor acima do permitido (até 12 dígitos antes da vírgula).',
  ambiguous_dot: 'Use vírgula para separar as casas decimais.',
}

/** Texto do erro do campo de custo (em branco não é erro: remove o custo). */
export function unitCostFieldMessage(error: UnitCostInputError): string {
  return error === 'required' ? INVALID_COST : UNIT_COST_FIELD_ERRORS[error]
}

const withField = (field: MaterialMessageField, text: string): MaterialMessage => ({
  field,
  text,
  uncertain: false,
})

function categorySave(error: CatalogError): MaterialMessage {
  if (error.kind === 'conflict')
    return withField('name', 'Já existe uma categoria de material com esse nome.')
  if (error.kind === 'not_found') return general(CATEGORY_GONE)
  if (error.kind === 'validation') return general('Não foi possível salvar. Verifique o nome.')
  return commonMutationMessage(
    error,
    'Não foi possível confirmar se a categoria foi salva. Confira a lista antes de tentar de novo.',
  )
}

function categoryDelete(error: CatalogError): MaterialMessage {
  if (error.kind === 'conflict') return general('Só é possível excluir categorias sem materiais.')
  if (error.kind === 'not_found') return general(CATEGORY_GONE)
  return commonMutationMessage(
    error,
    'Não foi possível confirmar se a categoria foi excluída. Confira a lista.',
  )
}

function materialSave(error: CatalogError): MaterialMessage {
  if (error.kind === 'not_found')
    return withField('category', 'A categoria escolhida não está mais disponível.')
  if (error.kind === 'validation') return general('Não foi possível salvar. Verifique os dados.')
  return commonMutationMessage(
    error,
    'Não foi possível confirmar se o material foi salvo. Confira antes de tentar de novo.',
  )
}

function status(error: CatalogError): MaterialMessage {
  if (error.kind === 'not_found') return general(MATERIAL_GONE)
  return commonMutationMessage(
    error,
    'Não foi possível confirmar se o estado mudou. Confira antes de tentar de novo.',
  )
}

function enable(error: CatalogError): MaterialMessage {
  if (error.kind === 'conflict') return general('Esta unidade já está habilitada para o material.')
  if (error.kind === 'validation')
    return general('Esta unidade não é compatível com a unidade-base do material.')
  if (error.kind === 'not_found') return general(MATERIAL_GONE)
  return commonMutationMessage(
    error,
    'Não foi possível confirmar se a unidade foi habilitada. Confira antes de tentar de novo.',
  )
}

function remove(error: CatalogError): MaterialMessage {
  if (error.kind === 'conflict') {
    return general(
      'Esta unidade não pode ser removida: ela é a unidade-base ou já foi usada em movimentos de estoque ou em fichas técnicas.',
    )
  }
  if (error.kind === 'not_found') return general(MATERIAL_GONE)
  return commonMutationMessage(
    error,
    'Não foi possível confirmar se a unidade foi removida. Confira antes de tentar de novo.',
  )
}

function unitCost(error: CatalogError): MaterialMessage {
  if (error.kind === 'validation') {
    return general(
      'O servidor recusou o custo. Use um valor igual ou maior que zero, com até seis casas decimais.',
    )
  }
  if (error.kind === 'not_found') return general(MATERIAL_GONE)
  return commonMutationMessage(
    error,
    'Não foi possível confirmar se o custo foi salvo. Confira antes de tentar de novo.',
  )
}

function query(error: CatalogError): MaterialMessage {
  if (error.kind === 'forbidden') return general(QUERY_FORBIDDEN)
  return queryMessage(error, MATERIAL_GONE)
}

export function materialErrorMessage(
  operation: MaterialOperation,
  error: CatalogError,
): MaterialMessage {
  switch (operation) {
    case 'query':
      return query(error)
    case 'material_query':
      return error.kind === 'not_found' || error.kind === 'forbidden'
        ? general(MATERIAL_GONE)
        : query(error)
    case 'category_save':
      return categorySave(error)
    case 'category_delete':
      return categoryDelete(error)
    case 'material_save':
      return materialSave(error)
    case 'status':
      return status(error)
    case 'enable':
      return enable(error)
    case 'remove':
      return remove(error)
    case 'unit_cost':
      return unitCost(error)
  }
}
