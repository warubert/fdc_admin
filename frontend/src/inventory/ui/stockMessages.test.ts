import { describe, expect, it } from 'vitest'
import type { CatalogErrorKind } from '../../catalog/domain/category'
import {
  movementFieldMessage,
  STOCK_FAILED,
  STOCK_LOADING,
  stockFieldMessage,
  stockSetMessage,
  stockSetSuccess,
  VARIANT_UNAVAILABLE_TITLE,
} from './stockMessages'

describe('textos do saldo', () => {
  it('carregando e falha', () => {
    expect(STOCK_LOADING).toBe('Carregando estoque…')
    expect(STOCK_FAILED).toBe('Estoque indisponível.')
    expect(VARIANT_UNAVAILABLE_TITLE).toBe('Esta variante não está disponível.')
  })
})

describe('stockSetSuccess', () => {
  it('com ajuste gravado informa o saldo anterior e o novo', () => {
    expect(stockSetSuccess({ previousQuantity: 1200, quantity: 25, changed: true })).toBe(
      'Estoque atualizado de 1.200 un. para 25 un.',
    )
  })

  it('sem ajuste avisa que nada mudou', () => {
    expect(stockSetSuccess({ previousQuantity: 12, quantity: 12, changed: false })).toBe(
      'O estoque já era de 12 un. Nada foi alterado.',
    )
  })
})

describe('stockFieldMessage', () => {
  it.each([
    ['quantity', 'required', 'Informe a quantidade.'],
    ['quantity', 'invalid', 'Use apenas números inteiros.'],
    ['quantity', 'negative', 'A quantidade não pode ser negativa.'],
    ['quantity', 'too_large', 'Quantidade acima do permitido (até 9 dígitos).'],
    ['note', 'too_long', 'Use no máximo 500 caracteres.'],
  ] as const)('%s / %s', (field, error, text) => {
    expect(stockFieldMessage(field, error)).toBe(text)
  })
})

describe('movementFieldMessage (movimentos de material)', () => {
  it.each([
    ['reason', 'required', 'Selecione o motivo.'],
    ['note', 'required_for_other', 'Descreva o motivo na observação.'],
    ['note', 'too_long', 'Use no máximo 500 caracteres.'],
  ] as const)('%s / %s', (field, error, text) => {
    expect(movementFieldMessage(field, error)).toBe(text)
  })
})

const UNAVAILABLE = 'Serviço temporariamente indisponível. Tente novamente em instantes.'
const UNCERTAIN =
  'Não foi possível confirmar se o estoque foi atualizado. Tentar de novo usa a mesma chave e não altera o estoque duas vezes.'

describe('stockSetMessage', () => {
  it.each([
    [
      'conflict',
      'Este envio conflita com um anterior. Feche o diálogo, confira o histórico e defina a quantidade de novo.',
      false,
    ],
    [
      'validation',
      'O servidor recusou a quantidade. Use um número inteiro igual ou maior que zero.',
      false,
    ],
    ['forbidden', 'Você não tem permissão para esta ação.', false],
    ['unauthorized', 'Não foi possível confirmar sua sessão. Envie novamente.', false],
    ['unavailable', UNAVAILABLE, false],
    ['network', UNCERTAIN, true],
    ['unexpected', UNCERTAIN, true],
    ['not_found', 'Esta variante não está mais disponível.', false],
  ] as [CatalogErrorKind, string, boolean][])('%s', (kind, text, uncertain) => {
    expect(stockSetMessage({ kind })).toEqual({ field: 'general', text, uncertain })
  })
})
