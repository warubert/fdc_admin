import { describe, expect, it } from 'vitest'
import type { CatalogErrorKind } from '../../catalog/domain/category'
import {
  PRICE_FAILED,
  PRICE_INPUT_ERRORS,
  PRICE_LOADING,
  PRICE_MISSING,
  PRICE_SUCCESS,
  ZERO_CONFIRMATION,
  priceSaveMessage,
} from './priceMessages'

describe('textos da célula', () => {
  it('carregando, sem preço, falha e sucesso', () => {
    expect(PRICE_LOADING).toBe('Carregando preço…')
    expect(PRICE_MISSING).toBe('Sem preço')
    expect(PRICE_FAILED).toBe('Preço indisponível.')
    expect(PRICE_SUCCESS).toBe('Preço salvo.')
    expect(ZERO_CONFIRMATION).toBe('A variante ficará com preço R$ 0,00.')
  })
})

describe('erros de entrada', () => {
  it('um texto por erro do domínio', () => {
    expect(PRICE_INPUT_ERRORS).toEqual({
      required: 'Informe o preço.',
      negative: 'O preço não pode ser negativo.',
      too_many_decimals: 'Use no máximo duas casas decimais.',
      too_large: 'Valor acima do permitido (até 12 dígitos antes da vírgula).',
      invalid: 'Valor inválido. Ex.: 129,90 ou 1.234,56.',
    })
  })
})

describe('priceSaveMessage', () => {
  const cases: [CatalogErrorKind, string, 'price' | 'general', boolean][] = [
    ['validation', 'O servidor recusou o valor. Verifique o preço.', 'price', false],
    ['forbidden', 'Você não tem permissão para esta ação.', 'general', false],
    ['unauthorized', 'Não foi possível confirmar sua sessão. Envie novamente.', 'general', false],
    [
      'unavailable',
      'Serviço temporariamente indisponível. Tente novamente em instantes.',
      'general',
      false,
    ],
    [
      'network',
      'Não foi possível confirmar se o preço foi salvo. Confira antes de tentar de novo.',
      'general',
      true,
    ],
    [
      'unexpected',
      'Não foi possível confirmar se o preço foi salvo. Confira antes de tentar de novo.',
      'general',
      true,
    ],
    ['not_found', 'Esta variante não está mais disponível.', 'general', false],
  ]

  it.each(cases)('%s', (kind, text, field, uncertain) => {
    expect(priceSaveMessage({ kind })).toEqual({ field, text, uncertain })
  })

  it('não usa texto do servidor', () => {
    const message = priceSaveMessage({ kind: 'validation' })
    expect(message.text).not.toContain('servidor disse')
  })
})
