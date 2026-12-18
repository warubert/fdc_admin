import { describe, expect, it } from 'vitest'
import type { CatalogErrorKind } from '../../catalog/domain/category'
import { materialStockHref } from './materialStockRoute'
import {
  BALANCE_FAILED,
  BALANCE_LOADING,
  INACTIVE_NOTICE,
  MATERIAL_UNAVAILABLE_TITLE,
  materialFieldMessage,
  materialSaveMessage,
  STOCK_SUCCESS,
} from './materialStockMessages'

describe('textos fixos', () => {
  it('saldo, sucesso e indisponibilidade', () => {
    expect(BALANCE_LOADING).toBe('Carregando saldo…')
    expect(BALANCE_FAILED).toBe('Saldo indisponível.')
    expect(STOCK_SUCCESS).toBe('Movimento registrado.')
    expect(MATERIAL_UNAVAILABLE_TITLE).toBe('Este material não está disponível.')
    expect(INACTIVE_NOTICE).toBe('Material inativo: reative-o para registrar movimentos.')
  })
})

describe('materialStockHref', () => {
  it('monta o endereço da página de estoque', () => {
    expect(materialStockHref('abc')).toBe('/materiais/abc/estoque')
  })
})

describe('materialFieldMessage', () => {
  it.each([
    ['quantity', 'required', 'Informe a quantidade.'],
    ['quantity', 'invalid', 'Use apenas números. Ex.: 1,5'],
    [
      'quantity',
      'negative',
      'Informe um número maior que zero. Para reduzir, use Saída ou Ajuste.',
    ],
    ['quantity', 'zero', 'A quantidade não pode ser zero.'],
    ['quantity', 'too_many_decimals', 'Use no máximo seis casas decimais.'],
    ['quantity', 'too_large', 'Quantidade acima do permitido.'],
    ['quantity', 'ambiguous_dot', 'Use vírgula para separar as casas decimais.'],
    ['unitCode', 'required', 'Selecione uma unidade habilitada para o material.'],
    ['unitCode', 'not_allowed', 'Selecione uma unidade habilitada para o material.'],
    ['reason', 'required', 'Selecione o motivo.'],
    ['note', 'required_for_other', 'Descreva o motivo na observação.'],
    ['note', 'too_long', 'Use no máximo 500 caracteres.'],
    ['unitCost', 'negative', 'O custo não pode ser negativo.'],
  ] as const)('%s / %s', (field, error, text) => {
    expect(materialFieldMessage(field, error as never)).toBe(text)
  })
})

const UNAVAILABLE = 'Serviço temporariamente indisponível. Tente novamente em instantes.'
const UNCERTAIN =
  'Não foi possível confirmar se o movimento foi registrado. Tentar de novo usa a mesma chave e não duplica o movimento.'

describe('materialSaveMessage', () => {
  it.each([
    [
      'conflict',
      'O movimento foi recusado: o saldo ficaria negativo ou a chave já foi usada com outros dados. Confira o saldo e o histórico.',
      false,
    ],
    [
      'validation',
      'O servidor recusou os dados do movimento (unidade, quantidade, material inativo ou custo). Revise os campos.',
      false,
    ],
    ['not_found', 'Este material não está mais disponível.', false],
    ['forbidden', 'Você não tem permissão para esta ação.', false],
    ['unauthorized', 'Não foi possível confirmar sua sessão. Envie novamente.', false],
    ['unavailable', UNAVAILABLE, false],
    ['network', UNCERTAIN, true],
    ['unexpected', UNCERTAIN, true],
  ] as [CatalogErrorKind, string, boolean][])('%s', (kind, text, uncertain) => {
    expect(materialSaveMessage({ kind })).toMatchObject({ field: 'general', text, uncertain })
  })
})
