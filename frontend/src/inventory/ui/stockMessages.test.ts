import { describe, expect, it } from 'vitest'
import type { CatalogErrorKind } from '../../catalog/domain/category'
import {
  movementFieldMessage,
  movementSaveMessage,
  STOCK_FAILED,
  STOCK_LOADING,
  STOCK_SUCCESS,
  VARIANT_UNAVAILABLE_TITLE,
} from './stockMessages'

describe('textos do saldo', () => {
  it('carregando, falha e sucesso', () => {
    expect(STOCK_LOADING).toBe('Carregando estoque…')
    expect(STOCK_FAILED).toBe('Estoque indisponível.')
    expect(STOCK_SUCCESS).toBe('Movimento registrado.')
    expect(VARIANT_UNAVAILABLE_TITLE).toBe('Esta variante não está disponível.')
  })
})

describe('movementFieldMessage', () => {
  it.each([
    ['quantity', 'required', 'Informe a quantidade.'],
    ['quantity', 'invalid', 'Use apenas números inteiros.'],
    ['quantity', 'zero', 'A quantidade não pode ser zero.'],
    [
      'quantity',
      'negative_not_allowed',
      'Informe um número maior que zero. Para reduzir, use Saída ou Ajuste.',
    ],
    ['quantity', 'too_large', 'Quantidade acima do permitido (até 9 dígitos).'],
    ['reason', 'required', 'Selecione o motivo.'],
    ['note', 'required_for_other', 'Descreva o motivo na observação.'],
    ['note', 'too_long', 'Use no máximo 500 caracteres.'],
    ['unitCost', 'invalid', 'Valor inválido. Ex.: 12,50 ou 0,125.'],
    ['unitCost', 'required', 'Valor inválido. Ex.: 12,50 ou 0,125.'],
    ['unitCost', 'negative', 'O custo não pode ser negativo.'],
    ['unitCost', 'too_many_decimals', 'Use no máximo seis casas decimais.'],
    ['unitCost', 'too_large', 'Valor acima do permitido (até 12 dígitos antes da vírgula).'],
    ['unitCost', 'ambiguous_dot', 'Use vírgula para separar as casas decimais.'],
  ] as const)('%s / %s', (field, error, text) => {
    expect(movementFieldMessage(field, error)).toBe(text)
  })
})

const UNAVAILABLE = 'Serviço temporariamente indisponível. Tente novamente em instantes.'
const UNCERTAIN =
  'Não foi possível confirmar se o movimento foi registrado. Tentar de novo usa a mesma chave e não duplica o movimento.'

describe('movementSaveMessage', () => {
  it.each([
    [
      'conflict',
      'O movimento foi recusado: o saldo ficaria negativo ou fora do limite. Confira o saldo e o histórico.',
      false,
    ],
    ['validation', 'O servidor recusou os dados do movimento. Revise os campos.', false],
    ['forbidden', 'Você não tem permissão para esta ação.', false],
    ['unauthorized', 'Não foi possível confirmar sua sessão. Envie novamente.', false],
    ['unavailable', UNAVAILABLE, false],
    ['network', UNCERTAIN, true],
    ['unexpected', UNCERTAIN, true],
    ['not_found', 'Esta variante não está mais disponível.', false],
  ] as [CatalogErrorKind, string, boolean][])('%s', (kind, text, uncertain) => {
    expect(movementSaveMessage({ kind })).toEqual({ field: 'general', text, uncertain })
  })
})
