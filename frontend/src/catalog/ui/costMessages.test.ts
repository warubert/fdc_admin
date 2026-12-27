import { describe, expect, it } from 'vitest'
import type { CatalogErrorKind } from '../domain/category'
import {
  costFieldMessage,
  costLoadMessage,
  costSaveMessage,
  COSTS_NOT_CALCULATED,
  COSTS_SAVED,
  MATERIALS_WITHOUT_COST,
} from './costMessages'

describe('textos fixos', () => {
  it('avisos', () => {
    expect(COSTS_SAVED).toBe('Ficha de custos salva.')
    expect(COSTS_NOT_CALCULATED).toBe('Não calculado')
    expect(MATERIALS_WITHOUT_COST).toBe(
      'Há materiais sem custo unitário. O custo total e a margem só aparecem depois que todos tiverem custo:',
    )
  })
})

describe('costFieldMessage', () => {
  it.each([
    ['quantity', 'required', 'Informe a quantidade.'],
    ['quantity', 'zero', 'A quantidade precisa ser maior que zero.'],
    ['quantity', 'negative', 'A quantidade precisa ser maior que zero.'],
    ['quantity', 'too_many_decimals', 'Use no máximo seis casas decimais.'],
    ['quantity', 'too_large', 'Quantidade acima do permitido (até 1.000.000.000).'],
    ['quantity', 'ambiguous_dot', 'Use vírgula para separar as casas decimais.'],
    ['quantity', 'invalid', 'Valor inválido. Ex.: 1,5 ou 0,25.'],
    ['quantity', 'duplicate', 'Este material já está na ficha.'],
    ['money', 'required', 'Informe o valor (use 0 quando não houver).'],
    ['money', 'too_many_decimals', 'Use no máximo duas casas decimais.'],
    ['money', 'negative', 'O valor não pode ser negativo.'],
    ['loss', 'required', 'Informe a perda (use 0 quando não houver).'],
    ['loss', 'above_100', 'A perda vai de 0 a 100%.'],
    ['loss', 'too_many_decimals', 'Use no máximo duas casas decimais.'],
  ] as const)('%s / %s', (field, error, text) => {
    expect(costFieldMessage(field, error)).toBe(text)
  })
})

describe('costSaveMessage', () => {
  it.each([
    ['validation', 'O servidor recusou a ficha. Revise as quantidades e os valores.', false],
    [
      'not_found',
      'Algum material da ficha ou a própria variante não está mais disponível. Recarregue a página.',
      false,
    ],
    ['forbidden', 'Você não tem permissão para esta ação.', false],
    [
      'network',
      'Não foi possível confirmar se a ficha foi salva. Confira os custos antes de tentar de novo.',
      true,
    ],
  ] as [CatalogErrorKind, string, boolean][])('%s', (kind, text, uncertain) => {
    expect(costSaveMessage({ kind })).toMatchObject({ text, uncertain })
  })
})

describe('costLoadMessage', () => {
  it('falha de consulta', () => {
    expect(costLoadMessage({ kind: 'network' })).toBe(
      'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
    )
  })
})
